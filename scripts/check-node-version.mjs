import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const packageJson = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
);
const requiredNode = packageJson.engines.node.match(/\d+(?:\.\d+)+/)?.[0];
const [requiredPackageManagerName, requiredPackageManagerVersion] =
  packageJson.packageManager.split('@');

const compareVersions = (left, right) => {
  const leftParts = left.split('.').map(Number);
  const rightParts = right.split('.').map(Number);
  const length = Math.max(leftParts.length, rightParts.length);

  for (let index = 0; index < length; index += 1) {
    const leftPart = leftParts[index] ?? 0;
    const rightPart = rightParts[index] ?? 0;
    if (leftPart === rightPart) continue;
    return leftPart > rightPart ? 1 : -1;
  }

  return 0;
};

const parsePackageManager = (userAgent) => {
  const match = userAgent?.match(/(?:^|\s)([^/\s]+)\/([^\s]+)/);
  if (!match) return null;
  return { name: match[1], version: match[2] };
};

export function validateRuntime({
  nodeVersion = process.versions.node,
  packageManagerUserAgent = process.env.npm_config_user_agent,
} = {}) {
  const errors = [];
  const packageManager = parsePackageManager(packageManagerUserAgent);

  if (!requiredNode || compareVersions(nodeVersion, requiredNode) < 0) {
    errors.push(
      `Unsupported Node.js ${nodeVersion}. RandoMeal requires >=${requiredNode}. ` +
        'Run your Node version manager in the repository root (for example: nvm use).',
    );
  }

  if (!packageManager) {
    errors.push(
      `Unable to determine the package manager version. RandoMeal requires ${packageJson.packageManager}. ` +
        'Run preflight through the pinned npm package manager.',
    );
  } else if (
    packageManager.name !== requiredPackageManagerName ||
    packageManager.version !== requiredPackageManagerVersion
  ) {
    errors.push(
      `Unsupported package manager ${packageManager.name}@${packageManager.version}. ` +
        `RandoMeal requires ${packageJson.packageManager}.`,
    );
  }

  return {
    errors,
    nodeVersion,
    packageManager,
    requiredNode,
    requiredPackageManager: packageJson.packageManager,
    supported: errors.length === 0,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = validateRuntime();
  if (!result.supported) {
    console.error(result.errors.join('\n'));
    process.exit(1);
  }

  console.log(
    `Node.js ${result.nodeVersion} and ${result.packageManager.name}@${result.packageManager.version} ` +
      'satisfy the RandoMeal runtime requirement.',
  );
}
