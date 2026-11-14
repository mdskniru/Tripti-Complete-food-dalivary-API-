#!/bin/bash
set -e

# Render assigns a dynamic port through the PORT environment variable (default: 80)
PORT="${PORT:-80}"

echo "Starting Apache on port ${PORT}..."

# Update Apache configuration to listen on the assigned PORT
sed -i "s/Listen 80/Listen ${PORT}/g" /etc/apache2/ports.conf 2>/dev/null || true
sed -i "s/<VirtualHost \*:80>/<VirtualHost \*:${PORT}>/g" /etc/apache2/sites-available/000-default.conf 2>/dev/null || true

exec apache2-foreground
