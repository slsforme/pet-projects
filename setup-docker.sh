#!/bin/bash

# Docker Installation Script for Ubuntu
# Execute this script with sudo privileges

set -e  # Exit script on any error

# Update existing packages
echo "Updating package lists..."
apt-get update -qq

# Install prerequisites
echo "Installing required dependencies..."
apt-get install -qq -y \
    ca-certificates \
    curl \
    gnupg \
    lsb-release \
    software-properties-common \
    apt-transport-https

# Add Docker's official GPG key
echo "Adding Docker GPG key..."
mkdir -p /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg

# Add Docker repository
echo "Adding Docker repository..."
echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
  $(lsb_release -cs) stable" | tee /etc/apt/sources.list.d/docker.list > /dev/null

# Update package lists again
echo "Updating package lists with Docker repository..."
apt-get update -qq

# Install Docker components
echo "Installing Docker packages..."
apt-get install -qq -y \
    docker-ce \
    docker-ce-cli \
    containerd.io \
    docker-buildx-plugin \
    docker-compose-plugin

# Add current user to docker group
echo "Adding user to docker group..."
usermod -aG docker $SUDO_USER

# Verify Docker installation
echo "Verifying Docker installation..."
docker --version
docker-compose --version

# Test Docker with hello-world container
echo "Testing Docker installation..."
docker run --rm hello-world

echo ""
echo "Docker installation completed successfully!"
echo "Please log out and back in for group changes to take effect."
echo "You can then verify with: docker run hello-world"