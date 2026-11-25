FROM php:8.2-apache

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates libcurl4-openssl-dev \
    && docker-php-ext-install curl pdo_mysql \
    && a2enmod headers rewrite \
    && printf '\nServerLimit 10\nMaxRequestWorkers 10\n' >> /etc/apache2/mods-available/mpm_prefork.conf \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /var/www/html
COPY backend/ /var/www/html/
COPY backend/docker-entrypoint.sh /usr/local/bin/tripti-entrypoint

RUN chmod +x /usr/local/bin/tripti-entrypoint \
    && chown -R www-data:www-data /var/www/html \
    && chmod -R 755 /var/www/html

RUN printf 'SetEnvIf Authorization "(.*)" HTTP_AUTHORIZATION=$1\n' > /etc/apache2/conf-available/tripti-auth.conf \
    && a2enconf tripti-auth

EXPOSE 10000
ENTRYPOINT ["/usr/local/bin/tripti-entrypoint"]
