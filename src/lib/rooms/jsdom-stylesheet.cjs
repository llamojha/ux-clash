// Turbopack gives bundled modules a virtual __dirname. Embed jsdom 29's own
// stylesheet until we can require a Node version supported by jsdom 31.
module.exports = function inlineStylesheet(source) {
  const read = `fs.readFileSync(
  path.resolve(__dirname, "../../../browser/default-stylesheet.css"),
  { encoding: "utf-8" }
)`
  if (!source.includes(read)) throw new Error("Review jsdom stylesheet loading after upgrade")
  const file = process.getBuiltinModule("path").resolve(this.context, "../../../browser/default-stylesheet.css")
  this.addDependency(file)
  return source.replace(read, () => JSON.stringify(process.getBuiltinModule("fs").readFileSync(file, "utf8")))
}
