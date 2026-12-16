const fs = require("fs");
const path = require("path");
const solc = require("solc");

const projectRoot = path.join(__dirname, "..");
const sourceName = "contracts/AfriKES.sol";
const sourcePath = path.join(projectRoot, sourceName);

function findImports(importPath) {
  const candidates = [
    path.join(projectRoot, "node_modules", importPath),
    path.join(projectRoot, "..", "node_modules", importPath), // npm workspaces install here
    path.join(projectRoot, importPath)
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return { contents: fs.readFileSync(candidate, "utf8") };
  }
  return { error: `Import not found: ${importPath}` };
}

const input = {
  language: "Solidity",
  sources: { [sourceName]: { content: fs.readFileSync(sourcePath, "utf8") } },
  settings: {
    optimizer: { enabled: true, runs: 200 },
    outputSelection: { "*": { "*": ["abi", "evm.bytecode", "evm.deployedBytecode", "metadata"] } }
  }
};

const output = JSON.parse(solc.compile(JSON.stringify(input), { import: findImports }));
const errors = output.errors || [];
for (const error of errors) console.error(error.formattedMessage);
if (errors.some((error) => error.severity === "error")) process.exit(1);

const contract = output.contracts[sourceName].AfriKES;
const artifact = {
  _format: "hh-sol-artifact-1",
  contractName: "AfriKES",
  sourceName,
  abi: contract.abi,
  bytecode: `0x${contract.evm.bytecode.object}`,
  deployedBytecode: `0x${contract.evm.deployedBytecode.object}`,
  linkReferences: {},
  deployedLinkReferences: {}
};

const artifactDirectory = path.join(projectRoot, "artifacts", "contracts", "AfriKES.sol");
fs.mkdirSync(artifactDirectory, { recursive: true });
fs.writeFileSync(path.join(artifactDirectory, "AfriKES.json"), JSON.stringify(artifact, null, 2) + "\n");
console.log(`Compiled AfriKES with solc ${solc.version()}`);
