# Developer Guide for @fnet/auto-conda-env

## Overview

The `@fnet/auto-conda-env` library is designed to automate the management and creation of Conda environments with specific package requirements. This tool is particularly useful for developers who frequently need to set up Python environments, ensuring that required packages and versions are correctly installed while minimizing redundant environment setups. The library allows users to create environments that can be reused if they match the specified package requirements and Python version.

## Installation

To integrate `@fnet/auto-conda-env` into your project, you can install it via npm or yarn. Use one of the following commands in your terminal:

```sh
npm install @fnet/auto-conda-env
```

or

```sh
yarn add @fnet/auto-conda-env
```

## Usage

The library's core functionality revolves around creating and managing Conda environments. Here's a breakdown of how you can use this tool in real-world scenarios:

### Creating an Environment with Specific Packages

To create a new Conda environment or reuse an existing one based on package and Python version specifications, utilize the library's main function. This function checks if an environment that fulfills the requirements exists and either reuses it or sets up a new one accordingly.

#### Example

Let's say you need a Python environment with version 3.8 and a particular set of packages:

```javascript
import autoCondaEnv from '@fnet/auto-conda-env';

async function setupEnvironment() {
  const environmentDetails = await autoCondaEnv({
    pythonVersion: '3.8',
    packages: [
      { package: 'numpy', version: '^1.21.0' },
      { package: 'pandas', version: '^1.3.0' }
    ]
  });
  
  console.log('Environment setup at:', environmentDetails.envDir);
}

setupEnvironment().catch(console.error);
```

### Utility Functions

Upon setting up or retrieving an environment, several utility functions are available to run scripts, execute code, or handle package management within this environment.

#### Running a Python Script

```javascript
async function runScript() {
  const env = await autoCondaEnv({ pythonVersion: '3.8', packages: [] });
  await env.runFile('/path/to/your/script.py');
}
```

#### Executing Inline Python Code

```javascript
async function runInlineCode() {
  const env = await autoCondaEnv({ pythonVersion: '3.8', packages: [] });
  await env.runCode('print("Hello from within the Conda environment!")');
}
```

#### Managing Packages with Pip

```javascript
async function managePackages() {
  const env = await autoCondaEnv({ pythonVersion: '3.8', packages: [] });
  await env.runPip(['install', 'requests']);
}
```

## Examples

Here are more code snippets that showcase the typical usage patterns of `@fnet/auto-conda-env`:

### Using an Existing Environment

```javascript
async function useExistingEnvironment() {
  const env = await autoCondaEnv({
    pythonVersion: '>=3.6 <3.9',
    packages: [{ package: 'matplotlib', version: '*' }]
  });
  console.log(`Using environment located at: ${env.envDir}`);
}
```

### Creating Environments Strictly by Channel

```javascript
async function environmentWithChannel() {
  const env = await autoCondaEnv({
    pythonVersion: '3.8',
    packages: [{ package: 'scipy', version: '1.5.2', channel: 'conda-forge' }],
    strictChannelMatch: true
  });
  console.log('Environment with specific channel set up at:', env.envDir);
}
```

## Acknowledgement

If applicable, please acknowledge the use of any external libraries or contributors that have influenced the development of `@fnet/auto-conda-env`. This helps to foster a supportive community and gives credit to those whose work was beneficial.