const app = require("./app");
const { startNewsCacheRefresher } = require("./utils/newsCache");

// ℹ️ Sets the PORT for our app to have access to it. If no env has been set, we hard code it to 5005
const PORT = process.env.PORT || 5005;

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
  // Warms the news↔poem cache immediately, then keeps it fresh on a timer
  // for the life of the process — see utils/newsCache.js.
  startNewsCacheRefresher();
});
