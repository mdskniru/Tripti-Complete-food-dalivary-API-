FROM php:8.2-apache

# Install system dependencies & CA certificates for TiDB Cloud SSL
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    libpng-dev \
    libonig-dev \
    libxml2-dev \
    zip \
    unzip \
    && update-ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Install and enable mysqli, pdo, and pdo_mysql extensions
RUN docker-php-ext-install mysqli pdo pdo_mysql

# Enable Apache modules required for routing, CORS headers & Auth tokens
RUN a2enmod rewrite headers setenvif

# Configure Apache virtual host with AllowOverride All and Authorization header support
RUN echo '<Directory /var/www/html>\n\
    Options -Indexes +FollowSymLinks\n\
    AllowOverride All\n\
    Require all granted\n\
</Directory>' > /etc/apache2/conf-available/override.conf \
    && a2enconf override

# Set working directory to Apache document root
WORKDIR /var/www/html

# Copy backend files from backend directory
COPY backend/ /var/www/html/

# Set up the startup script to support Render's dynamic $PORT
COPY backend/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN sed -i 's/\r$//' /usr/local/bin/docker-entrypoint.sh \
    && chmod +x /usr/local/bin/docker-entrypoint.sh \
    && chown -R www-data:www-data /var/www/html \
    && chmod -R 755 /var/www/html

EXPOSE 80 10000

ENTRYPOINT ["docker-entrypoint.sh"]
