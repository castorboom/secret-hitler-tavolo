// Funzione serverless per Vercel: tutta l'API passa da qui.
module.exports = (req, res) => require('../lib/api').handle(req, res);
