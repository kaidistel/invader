// Keep the Vercel entry compatible with its CommonJS function loader.
module.exports = async function split(req, res) {
 const {handleSplit} = await import('../split-handler.mjs');
 return handleSplit(req, res);
};
