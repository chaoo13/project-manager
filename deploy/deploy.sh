#!/bin/bash
# Deployment Script - Run from your local machine
# Usage: ./deploy.sh <ec2-host> <key-file>
# Example: ./deploy.sh ec2-user@your-ec2-ip.amazonaws.com ~/.ssh/your-key.pem

set -e

if [ -z "$1" ] || [ -z "$2" ]; then
    echo "Usage: ./deploy.sh <ec2-user@host> <key-file>"
    echo "Example: ./deploy.sh ubuntu@54.123.45.67 ~/.ssh/my-key.pem"
    exit 1
fi

EC2_HOST=$1
KEY_FILE=$2
REMOTE_DIR="/opt/project-manager"
LOCAL_DIR="$(dirname $(dirname $(realpath $0)))"

echo "=========================================="
echo "Deploying Project Manager to AWS EC2"
echo "=========================================="
echo "Host: $EC2_HOST"
echo "Local Dir: $LOCAL_DIR"
echo "Remote Dir: $REMOTE_DIR"
echo ""

# Create temporary directory for deployment files
echo "[1/5] Preparing deployment files..."
TEMP_DIR=$(mktemp -d)
cp -r "$LOCAL_DIR"/* "$TEMP_DIR/"
rm -rf "$TEMP_DIR/node_modules"
rm -rf "$TEMP_DIR/database"
rm -f "$TEMP_DIR/.env"

# Copy files to EC2 (preserve .env and database)
echo "[2/5] Copying files to EC2..."
ssh -i "$KEY_FILE" "$EC2_HOST" "sudo mkdir -p $REMOTE_DIR && sudo chown -R \$USER:\$USER $REMOTE_DIR"
rsync -avz --delete --exclude='.env' --exclude='database/' -e "ssh -i $KEY_FILE" "$TEMP_DIR/" "$EC2_HOST:$REMOTE_DIR/"

# Setup environment file (only if not exists)
echo "[3/5] Setting up environment..."
ssh -i "$KEY_FILE" "$EC2_HOST" "cd $REMOTE_DIR && [ ! -f .env ] && cp .env.production .env || echo '.env already exists, skipping...'"

# Setup database directory with correct permissions
echo "[3.5/5] Setting up database directory..."
ssh -i "$KEY_FILE" "$EC2_HOST" "mkdir -p $REMOTE_DIR/database && sudo chown -R 1001:1001 $REMOTE_DIR/database && sudo chmod -R 777 $REMOTE_DIR/database"

# Build and start containers
echo "[4/5] Building and starting Docker containers..."
ssh -i "$KEY_FILE" "$EC2_HOST" "cd $REMOTE_DIR && docker-compose down || true"
ssh -i "$KEY_FILE" "$EC2_HOST" "cd $REMOTE_DIR && docker-compose build --no-cache"
ssh -i "$KEY_FILE" "$EC2_HOST" "cd $REMOTE_DIR && docker-compose up -d"

# Check status
echo "[5/5] Checking deployment status..."
sleep 5
ssh -i "$KEY_FILE" "$EC2_HOST" "docker ps"

# Cleanup
rm -rf "$TEMP_DIR"

echo ""
echo "=========================================="
echo "Deployment Complete!"
echo "=========================================="
echo "Your application should be running at:"
echo "  http://$EC2_HOST:3000"
echo ""
echo "To view logs:"
echo "  ssh -i $KEY_FILE $EC2_HOST 'docker logs -f project-manager'"
echo ""
