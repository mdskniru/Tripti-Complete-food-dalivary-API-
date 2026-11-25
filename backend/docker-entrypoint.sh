#!/bin/bash
set -e

# Render assigns a dynamic port through the PORT environment variable (default: 5000)
PORT="${PORT:-5000}"

echo "Starting Apache on 0.0.0.0:${PORT}..."

# Update Apache configuration to listen on the assigned PORT on all interfaces
sed -i "s/^Listen 80$/Listen 0.0.0.0:${PORT}/g" /etc/apache2/ports.conf 2>/dev/null || true
sed -i "s/<VirtualHost \*:80>/<VirtualHost *:${PORT}>/g" /etc/apache2/sites-available/000-default.conf 2>/dev/null || true

exec apache2-foreground
