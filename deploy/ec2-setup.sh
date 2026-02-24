#!/bin/bash
# AWS EC2 Ubuntu Server Setup Script
# Run this script on a fresh EC2 Ubuntu instance

set -e

echo "=========================================="
echo "Project Manager - EC2 Setup Script"
echo "=========================================="

# Update system
echo "[1/6] Updating system packages..."
sudo apt-get update -y
sudo apt-get upgrade -y

# Install Docker
echo "[2/6] Installing Docker..."
sudo apt-get install -y \
    ca-certificates \
    curl \
    gnupg \
    lsb-release

sudo mkdir -p /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg

echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
  $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt-get update -y
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin

# Add current user to docker group
sudo usermod -aG docker $USER

# Install Docker Compose standalone
echo "[3/6] Installing Docker Compose..."
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Install nginx
echo "[4/6] Installing Nginx..."
sudo apt-get install -y nginx

# Install certbot for SSL (optional)
echo "[5/6] Installing Certbot for SSL..."
sudo apt-get install -y certbot python3-certbot-nginx

# Create application directory
echo "[6/6] Setting up application directory..."
sudo mkdir -p /opt/project-manager
sudo chown -R $USER:$USER /opt/project-manager

echo ""
echo "=========================================="
echo "Setup Complete!"
echo "=========================================="
echo ""
echo "Next Steps:"
echo "1. Log out and log back in (for docker group)"
echo "2. Copy your application files to /opt/project-manager"
echo "3. Run: cd /opt/project-manager && docker-compose up -d"
echo ""
echo "For SSL setup with your domain:"
echo "  sudo certbot --nginx -d yourdomain.com"
echo ""
