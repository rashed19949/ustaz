# للتجربة على السيرفر المنزلي أو أي جهاز فيه Docker
FROM php:8.3-apache
RUN a2enmod headers expires rewrite \
 && sed -i 's/AllowOverride None/AllowOverride All/g' /etc/apache2/apache2.conf
COPY public_html/ /var/www/html/
RUN chown -R www-data:www-data /var/www/html/private
EXPOSE 80
