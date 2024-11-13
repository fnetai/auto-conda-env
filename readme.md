# @fnet/auto-conda-env

## Introduction

The `@fnet/auto-conda-env` project is designed to facilitate the dynamic management of Conda environments. Its primary purpose is to create and manage Python environments efficiently by checking existing setups and reusing them when possible, based on the specified requirements. This feature is particularly useful for developers and data scientists who frequently work with different projects requiring varying Python environments and packages.

## How It Works

The project operates by creating Conda environments on demand while actively reusing any existing environments that match the specified Python version and package requirements. It handles the necessary setup by checking for Python version compatibility and package matching, thus eliminating redundant environment creations. Users provide the desired Python version and list of packages, and the project automates the environment setup and management behind the scenes.

## Key Features

- **Environment Reuse**: Reutilizes pre-existing Conda environments if they match the specified configurations (Python version and required packages), saving time and resources.
- **Flexible Environment Management**: Offers options for strict or flexible management, allowing users to choose how environments should be matched and reused.
- **Automatic Environment Setup**: Creates new environments with the desired Python version and packages when no existing environment matches the criteria.
- **Metadata Management**: Maintains a metadata file for each environment to track installed packages and configurations, aiding in environment validation and reuse.
- **Python and Package Management Utilities**: Provides utility functions to run Python files and scripts within the created environments.

## Conclusion

This project simplifies the process of managing Conda environments by promoting efficient reuse and setup based on user-specified configurations. Its automation capabilities help users maintain consistency across projects requiring different Python setups, making it a valuable tool for anyone who regularly works in environments reliant on specific Python versions and package configurations.