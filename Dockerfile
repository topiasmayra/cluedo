FROM nginx:alpine

COPY index.html style.css game.js app.js /usr/share/nginx/html/

EXPOSE 80
