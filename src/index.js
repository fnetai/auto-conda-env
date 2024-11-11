import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import fnetShellFlow from '@fnet/shell-flow';
import semver from 'semver';

const baseDir = join(homedir(), '.auto_conda_envs');

/**
 * Dynamically manages Conda environments. Reuses environments if packages match.
 *
 * @param {Object} args - Input arguments for environment creation.
 * @param {string} args.pythonVersion - Desired Python version.
 * @param {Array} args.packages - Array of package definitions (name, version, channel).
 * @param {string} [args.defaultChannel="conda-forge"] - Default channel for unspecified packages.
 * @param {boolean} [args.strictChannelMatch=false] - Strict channel matching for packages.
 * @returns {Promise<Object>} - Environment details and utility functions.
 */
export default async (args) => {
  const { pythonVersion, packages, defaultChannel = 'conda-forge', strictChannelMatch = false } = args;

  if (!pythonVersion || !Array.isArray(packages)) {
    throw new Error("Invalid arguments: 'pythonVersion' and 'packages' are required.");
  }

  const requestedPackages = packages.map((pkg) => ({
    name: pkg.name,
    version: pkg.version ? semver.validRange(pkg.version) || '*' : '*',
    channel: pkg.channel || defaultChannel,
  }));

  const pythonVersionDir = join(baseDir, `python-${pythonVersion}`);
  if (!existsSync(baseDir)) mkdirSync(baseDir, { recursive: true });

  // Check existing environments
  const envDirs = existsSync(pythonVersionDir)
    ? readdirSync(pythonVersionDir, { withFileTypes: true })
      .filter((dirent) => dirent.isDirectory())
      .map((dirent) => join(pythonVersionDir, dirent.name))
    : [];

  for (const envDir of envDirs) {
    const metadataPath = join(envDir, 'metadata.json');
    try {
      if (existsSync(metadataPath)) {
        const metadata = JSON.parse(readFileSync(metadataPath, 'utf-8'));
        const isSubset = requestedPackages.every((reqPkg) =>
          metadata.installedPackages.some(
            (pkg) =>
              pkg.name === reqPkg.name &&
              semver.satisfies(pkg.version, reqPkg.version) &&
              (!strictChannelMatch || pkg.channel === reqPkg.channel)
          )
        );

        if (isSubset) {
          console.log(`Using existing environment at ${envDir}`);
          return environment({ envDir });
        }
      }
    } catch {
      console.warn(`Corrupted environment at ${envDir} will be removed.`);
      rmSync(envDir, { recursive: true, force: true });
    }
  }

  // Generate environment hash and directory
  const envHash = createHash('sha256')
    .update(
      pythonVersion +
      requestedPackages
        .map((pkg) => `${pkg.name}@${pkg.version || '*'}@${pkg.channel}`)
        .sort()
        .join(',')
    )
    .digest('hex')
    .substring(0, 12);

  const envDir = join(pythonVersionDir, envHash);
  mkdirSync(envDir, { recursive: true });

  // Build commands for environment creation
  const commands = [];
  const channels = [...new Set(requestedPackages.map((pkg) => pkg.channel || defaultChannel))];

  // Step 1: Create base environment
  const basePackages = requestedPackages
    .filter((pkg) => pkg.channel === channels[0])
    .map((pkg) => `${pkg.name}${pkg.version !== '*' ? `=${pkg.version}` : ''}`)
    .join(' ');

  if (basePackages) {
    commands.push(`conda create -y -p ${envDir} -c ${channels[0]} python=${pythonVersion} ${basePackages}`);
  }

  // Step 2: Add install commands for other channels
  channels.slice(1).forEach((channel) => {
    const channelPackages = requestedPackages
      .filter((pkg) => pkg.channel === channel)
      .map((pkg) => `${pkg.name}${pkg.version !== '*' ? `=${pkg.version}` : ''}`)
      .join(' ');

    if (channelPackages) {
      commands.push(`conda install -y -p ${envDir} -c ${channel} ${channelPackages}`);
    }
  });

  // Execute all commands
  try {
    console.log(`Executing environment setup commands:`);
    commands.forEach((cmd) => console.log(`  - ${cmd}`));

    await fnetShellFlow({
      commands,
      onError: 'stop',
    });

    const installedPackages = await getInstalledPackages(envDir);
    const metadata = {
      createdAt: new Date().toISOString(),
      pythonVersion,
      requestedPackages,
      installedPackages,
    };

    writeFileSync(join(envDir, 'metadata.json'), JSON.stringify(metadata, null, 2), 'utf-8');
    return environment({ envDir });
  } catch (error) {
    console.error(`Environment setup failed: ${error.message}`);
    rmSync(envDir, { recursive: true, force: true });
    throw new Error(`Failed to create environment: ${error.message}`);
  }
};

/**
 * Lists installed packages in the given Conda environment.
 *
 * @param {string} envDir - Path to the Conda environment.
 * @returns {Promise<Array>} - List of installed packages.
 */
async function getInstalledPackages(envDir) {
  const { exec } = await import('node:child_process');
  return new Promise((resolve, reject) => {
    exec(`conda list -p ${envDir} --json`, (err, stdout) => {
      if (err) return reject(new Error('Failed to retrieve installed packages.'));
      try {
        const packages = JSON.parse(stdout);
        resolve(
          packages.map((pkg) => ({
            name: pkg.name,
            version: pkg.version,
            channel: pkg.channel || 'unknown',
          }))
        );
      } catch {
        reject(new Error('Error parsing package list.'));
      }
    });
  });
}

/**
 * Provides utilities for interacting with the environment.
 *
 * @param {Object} options - Configuration for the environment.
 * @param {string} options.envDir - Path to the environment.
 * @returns {Object} - Utility functions for the environment.
 */
function environment({ envDir, wdir }) {
  return {
    envDir,
    pythonBin: join(envDir, 'bin', 'python'),
    pipBin: join(envDir, 'bin', 'pip'),
    runFile: async (filePath, options = {}) => {
      const cmd = `${join(envDir, 'bin', 'python')} ${filePath}`;
      return await fnetShellFlow({ commands: { steps: [cmd], wdir, } });
    },
    runCode: async (code, options = {}) => {
      const tempScript = join('/tmp', `temp_${Date.now()}.py`);
      writeFileSync(tempScript, code, 'utf-8');
      try {
        const cmd = `${join(envDir, 'bin', 'python')} ${tempScript}`;
        return await fnetShellFlow({ commands: { steps: [cmd], wdir, } });
      } finally {
        rmSync(tempScript, { force: true });
      }
    },
  };
}