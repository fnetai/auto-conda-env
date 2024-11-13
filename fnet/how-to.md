# Developer Guide for `@fnet/auto-conda-env`

## Overview

The `@fnet/auto-conda-env` library simplifies the management of Conda environments by dynamically creating and reusing them based on specified conditions. Developers can specify Python versions and required packages, and the library will automatically handle the creation and management of the environment. Its primary functionality is to ensure that you have consistent and repeatable environments that match your specified requirements, reducing overhead in setting up Python environments manually.

## Installation

To install `@fnet/auto-conda-env`, run one of the following commands in your terminal:

Using npm:
```bash
npm install @fnet/auto-conda-env
```

Using yarn:
```bash
yarn add @fnet/auto-conda-env
```

## Usage

### Real-World Example

Here is a basic example of how to use `@fnet/auto-conda-env` to create and manage a Conda environment:

```javascript
import autoCondaEnv from '@fnet/auto-conda-env';

async function setupEnvironment() {
  try {
    const env = await autoCondaEnv({
      pythonVersion: '3.8',
      packages: [
        { package: 'numpy', version: '1.21.0' },
        { package: 'pandas', version: '1.3.0' }
      ]
    });

    console.log(`Environment set up at: ${env.envDir}`);
    console.log(`Python executable: ${env.pythonBin}`);
    
    // Running a Python script
    await env.runFile('path/to/your_script.py');

    // Running inline Python code
    await env.runCode(`
      import sys
      print('Python version:', sys.version)
    `);
  } catch (error) {
    console.error('Failed to set up the environment:', error.message);
  }
}

setupEnvironment();
```

## Examples

### Creating and Reusing an Environment

To create a Conda environment with a specific Python version and packages, use the following:

```javascript
const env = await autoCondaEnv({
  pythonVersion: '3.9',
  packages: [{ package: 'requests', version: '2.25.1' }]
});
```

### Running a Script in the Environment

Once the environment is set up, you can run scripts using:

```javascript
await env.runFile('/path/to/script.py');
```

### Running Inline Code

Execute Python code directly within the environment:

```javascript
await env.runCode(`
  print("Hello from within the Conda environment!")
`);
```

## Acknowledgement

This guide pertains to the `@fnet/auto-conda-env` library and its functionality. The underlying processes rely on Conda and may use `fnetShellFlow` for command execution within the environments.