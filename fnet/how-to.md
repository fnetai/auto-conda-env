# Developer Guide for @fnet/auto-conda-env

## Overview
The `@fnet/auto-conda-env` library helps developers to dynamically create and manage Conda environments. It facilitates the reuse of existing environments when the required package specifications match, optimizing the setup process for Python projects. This library simplifies the management of dependencies and environments by checking for existing environments that satisfy given package constraints or creating new ones if needed.

## Installation
To use the `@fnet/auto-conda-env` library, follow the installation steps below:

```bash
# Using npm
npm install @fnet/auto-conda-env

# Using yarn
yarn add @fnet/auto-conda-env
```

## Usage
The primary function provided by this library allows for the creation or selection of an existing Conda environment based on specified package requirements and a Python version. Below is an example of how to use this library in a project.

### Setting Up an Environment
To set up a Conda environment with a specific Python version and a list of packages:

```javascript
import autoCondaEnv from '@fnet/auto-conda-env';

async function setupEnvironment() {
  try {
    const env = await autoCondaEnv({
      pythonVersion: '3.9',
      packages: [
        { name: 'numpy', version: '1.20.0', channel: 'conda-forge' },
        { name: 'pandas', version: '^1.2.0' }
      ],
    });
    console.log('Environment directory:', env.envDir);
  } catch (error) {
    console.error('Failed to setup environment:', error);
  }
}

setupEnvironment();
```

## Examples

### Creating a Simple Environment
Create an environment with Python version 3.8 and no additional packages:

```javascript
const env = await autoCondaEnv({
  pythonVersion: '3.8',
  packages: []
});
console.log('Environment set up at:', env.envDir);
```

### Reusing an Existing Environment
Attempt to reuse an environment with Python and packages; creation happens only if no suitable environment is found:

```javascript
const env = await autoCondaEnv({
  pythonVersion: '3.9',
  packages: [
    { name: 'scipy' }
  ],
  strictChannelMatch: true
});
console.log('Using environment at:', env.envDir);
```

### Running a Python Script
Run a Python file within a managed environment:

```javascript
await env.runFile('./scripts/my_script.py');
```

### Executing Inline Python Code
Execute Python code directly:

```javascript
await env.runCode(`
import sys
print(sys.version)
`);
```

## Acknowledgement
The development of `@fnet/auto-conda-env` was made possible by leveraging the `@fnet/shell-flow` library for executing shell commands, as well as integration with `semver` for semantic versioning.