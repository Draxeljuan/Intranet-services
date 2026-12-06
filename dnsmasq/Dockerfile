FROM alpine:3.20

RUN apk add --no-cache dnsmasq

COPY dnsmasq.conf.template /etc/dnsmasq.conf.template
COPY entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh

EXPOSE 53/udp 53/tcp

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
