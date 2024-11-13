# Developer Guide for @fnet/auto-conda-env

## Overview
`@fnet/auto-conda-env` is an npm library designed to facilitate the management of Conda environments by dynamically creating and reusing them based on specified Python versions and packages. It allows developers to efficiently handle Conda environments without manually managing the setup or dependencies. The library offers a straightforward API to create environments with specific package requirements and to execute scripts within these environments.

## Installation
You can add the `@fnet/auto-conda-env` library to your project using either npm or yarn:

```bash
npm install @fnet/auto-conda-env
```

or

```bash
yarn add @fnet/auto-conda-env
```

## Usage
Here are the steps to use `@fnet/auto-conda-env` for managing your Conda environments:

1. Import the library into your project.
2. Call the main function provided by the library to create or reuse a Conda environment based on specified Python versions and package requirements.
3. Utilize the returned utilities to interact with and execute scripts within the environment.

### Creating a Conda Environment

```javascript
import autoCondaEnv from '@fnet/auto-conda-env';

// Define your environment requirements
const args = {
  pythonVersion: '3.9',
  packages: [
    { name: 'numpy', version: '^1.21.0' },
    { name: 'pandas', version: '^1.3.0' }
  ],
  strictChannelMatch: true
};

// Create or use an existing environment
autoCondaEnv(args).then(env => {
  console.log(`Environment directory: ${env.envDir}`);

  // Executing a Python file
  env.runFile('script.py').then(() => {
    console.log('Script executed successfully.');
  });

  // Executing inline Python code
  const pythonCode = `
  import numpy as np
  print(np.__version__)
  `;
  env.runCode(pythonCode).then(() => {
    console.log('Code executed successfully.');
  });

}).catch(error => {
  console.error('Error setting up environment:', error);
});
```

## Examples

### Example 1: Simple Environment Setup

```javascript
autoCondaEnv({
  pythonVersion: '3.8',
  packages: [{ name: 'requests' }]
}).then(env => {
  // Use the environment
  console.log(`Using Python at: ${env.pythonBin}`);
}).catch(console.error);
```

### Example 2: Running a Python Script

```javascript
autoCondaEnv({
  pythonVersion: '3.7',
  packages: []
}).then(env => {
  env.runFile('/path/to/your_script.py').then(() => {
    console.log('Script executed.');
  }).catch(console.error);
});
```

## Acknowledgement
The library uses the `fnetShellFlow` utility from `@fnet/shell-flow` for executing shell commands, ensuring seamless environment setup and execution processes. 

This guide provides a basic overview and usage examples for `@fnet/auto-conda-env` to help developers effectively manage Conda environments.