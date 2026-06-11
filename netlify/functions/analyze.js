exports.handler = async function(event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  try {
    const { imageBase64, mediaType } = JSON.parse(event.body);

    const prompt = `Tu es un expert en jeux de société. Analyse cette photo des règles de comptage de points d'un jeu de société.

Extrais et retourne UNIQUEMENT un objet JSON valide (sans markdown, sans backticks, sans texte avant ou après) avec cette structure exacte :
{
  "nom": "Nom du jeu si visible, sinon Nouveau jeu",
  "sens": "desc",
  "regles": "Description courte du système de scoring en une phrase",
  "categories": [
    {
      "nom": "Nom de la catégorie",
      "couleur": "#E37083",
      "regle": "Description courte de comment calculer ces points",
      "calcType": "mult",
      "multVal": 1,
      "bareme": [],
      "sousChamps": []
    }
  ]
}

Règles importantes :
- calcType peut être "mult" (quantité × valeur fixe), "bareme" (barème par paliers), ou "sous_champs" (plusieurs sous-catégories)
- Pour calcType "mult" : renseigne multVal avec la valeur par unité
- Pour calcType "bareme" : renseigne bareme avec [{seuil:0,pts:0},{seuil:X,pts:Y}...]
- Pour calcType "sous_champs" : renseigne sousChamps avec [{nom:"...",multVal:1}...]
- Utilise des couleurs variées parmi : #E37083, #A8BF8A, #89B7C2, #FCCD86, #F49AA2, #7a9c60
- sens est "desc" si le plus haut gagne, "asc" si le plus bas gagne
- Retourne UNIQUEMENT le JSON, rien d autre`;

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: "claude-opus-4-6",
        max_tokens: 1000,
        messages: [{
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: mediaType || "image/jpeg",
                data: imageBase64
              }
            },
            { type: "text", text: prompt }
          ]
        }]
      })
    });

    if (!response.ok) {
      const err = await response.json();
      return {
        statusCode: response.status,
        body: JSON.stringify({ error: err.error?.message || "Erreur API" })
      };
    }

    const data = await response.json();
    const text = data.content.map(c => c.text || "").join("").trim();

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ result: text })
    };

  } catch (err) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message })
    };
  }
};
