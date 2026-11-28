#!/bin/bash
# setup-redis-ubuntu.sh - Install and configure Redis on Ubuntu for DM campaign scheduler

set -e  # Exit on any error

echo "🚀 Setting up Redis for GramFunnels DM Campaign Scheduler (Ubuntu)..."

# Update system packages
echo "📦 Updating system packages..."
sudo apt-get update -y

# Install Redis
echo "🔧 Installing Redis..."
sudo apt-get install -y redis-server

# Enable and start Redis service
echo "🔄 Starting Redis service..."
sudo systemctl enable redis-server
sudo systemctl start redis-server

# Check Redis status
echo "✅ Checking Redis status..."
sudo systemctl status redis-server --no-pager

# Configure Redis for production
echo "⚙️  Configuring Redis..."
sudo cp /etc/redis/redis.conf /etc/redis/redis.conf.backup

# Update Redis configuration for production
sudo tee -a /etc/redis/redis.conf << EOF

# Production optimizations for DM campaign scheduler
maxmemory 256mb
maxmemory-policy allkeys-lru
timeout 300
tcp-keepalive 300

# Security (uncomment if you want password protection)
# requirepass gramfunnels_redis_2024
EOF

# Restart Redis to apply configuration
echo "🔄 Restarting Redis with new configuration..."
sudo systemctl restart redis-server

# Test Redis connection
echo "🧪 Testing Redis connection..."
redis-cli ping

# Create systemd service for message worker (if not using PM2)
echo "📋 Creating systemd service for message worker..."
sudo tee /etc/systemd/system/gramfunnels-message-worker.service << EOF
[Unit]
Description=GramFunnels Message Worker
After=network.target redis-server.service
Requires=redis-server.service

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/home/ubuntu/gramfunnels-backend
ExecStart=/usr/bin/node src/workers/index.js
Restart=always
RestartSec=10
Environment=NODE_ENV=production
Environment=REDIS_URL=redis://localhost:6379

[Install]
WantedBy=multi-user.target
EOF

# Enable the service (but don't start it yet - we'll use PM2 instead)
sudo systemctl daemon-reload
sudo systemctl enable gramfunnels-message-worker

# Create Redis monitoring script
echo "📊 Creating Redis monitoring script..."
cat > ~/check-redis-status.sh << 'EOF'
#!/bin/bash
# check-redis-status.sh - Monitor Redis and message queue status

echo "=== Redis Status ==="
systemctl is-active redis-server && echo "✅ Redis is running" || echo "❌ Redis is not running"

echo "=== Redis Memory Usage ==="
redis-cli info memory | grep used_memory_human

echo "=== Message Queue Status ==="
echo "Checking for scheduled messages..."
redis-cli LLEN "bull:message-scheduling:waiting" 2>/dev/null || echo "0"

echo "=== Process Status ==="
echo "PM2 processes:"
pm2 status 2>/dev/null || echo "PM2 not running or no processes"

echo "=== Recent Logs ==="
echo "Redis logs:"
sudo tail -5 /var/log/redis/redis-server.log 2>/dev/null || echo "No Redis logs found"
EOF

chmod +x ~/check-redis-status.sh

echo "🎉 Redis setup complete!"
echo ""
echo "📋 Next steps:"
echo "1. Your Redis is now running on Ubuntu"
echo "2. Upload your new worker code to: /home/ubuntu/gramfunnels-backend/"
echo "3. Restart your PM2 processes: pm2 restart ecosystem.config.cjs"
echo "4. Test the scheduler by creating a DM campaign"
echo ""
echo "🔧 Useful commands:"
echo "  Check Redis status: ./check-redis-status.sh"
echo "  View Redis logs: sudo tail -f /var/log/redis/redis-server.log"
echo "  Connect to Redis: redis-cli"
echo "  Monitor message queue: redis-cli monitor"
echo "  Check PM2 status: pm2 status"
echo ""