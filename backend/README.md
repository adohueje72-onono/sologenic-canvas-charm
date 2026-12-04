# Deploy the survey API

The homepage posts one selected issue type and a description to `https://api.sologenicmigrate.com/api/survey`. Nginx forwards that path to Bun on `127.0.0.1:3101`. The frontend continues to run from `.output/server/index.mjs`.

## 1. Configure Resend

Verify a sending domain in Resend and create an API key with sending access. Set the sender to an address on that domain and the recipient to the inbox that should receive survey submissions. [Resend sending domains](https://resend.com/docs/dashboard/domains/introduction)

On the server, create or update the root-only environment file. The first command preserves any existing contents.

```sh
sudo touch /root/sologenic-canvas-charm/backend/.env
sudo chown root:root /root/sologenic-canvas-charm/backend/.env
sudo chmod 600 /root/sologenic-canvas-charm/backend/.env
sudoedit /root/sologenic-canvas-charm/backend/.env
```

```ini
RESEND_API_KEY=re_replace_me
SURVEY_FROM_EMAIL=survey@verified-sending-domain.com
SURVEY_EMAIL=your-survey-inbox@example.com
SURVEY_ALLOWED_ORIGINS=https://sologenic.world,https://www.sologenic.world
```

Keep this file on the server. On subsequent edits, use `sudoedit` directly to preserve the existing settings.

## 2. Install and start the backend service

Bun runs `backend/server.ts` directly. The Nitro build produces the frontend service artifact only. Deploy the updated checkout to `/root/sologenic-canvas-charm`, then run:

```sh
cd /root/sologenic-canvas-charm
sudo install -m 644 backend/sologenic-survey.service /etc/systemd/system/sologenic-survey.service
sudo systemctl daemon-reload
sudo systemctl enable sologenic-survey
sudo systemctl restart sologenic-survey
sudo systemctl status sologenic-survey --no-pager
sudo journalctl -u sologenic-survey -n 50 --no-pager
curl -i http://127.0.0.1:3101/api/survey
```

The last command should return `405 Method Not Allowed` because the endpoint accepts POST. The unit uses root by default so it can access the Bun executable and checkout under `/root`. After changing code or environment settings, run `sudo systemctl restart sologenic-survey`.

## 3. Install Nginx and configure the API hostname

These commands assume Ubuntu or Debian. If Nginx is already serving the frontend, reuse that instance.

```sh
sudo apt update
sudo apt install nginx
sudo systemctl enable --now nginx
```

Set an A record for `api.sologenic.world` to your server's public IPv4 address. Add an AAAA record only if the server can serve the API over IPv6. Allow inbound TCP 80 and 443 in the server firewall and hosting firewall. Port 3101 stays on loopback.

Check for an existing API virtual host before creating one.

```sh
sudo nginx -T 2>&1 | grep -n 'server_name.*api\.sologenic\.world'
```

Put this rate-limit zone in the Nginx `http` context, for example in a file under `/etc/nginx/conf.d/` if that directory is included there.

```nginx
limit_req_zone $binary_remote_addr zone=sologenic_survey:10m rate=5r/m;
```

Save the rate-limit directive above in `/etc/nginx/conf.d/sologenic-survey-limit.conf`. If a virtual host for `api.sologenic.world` already exists, add the exact-match location below to its serving block. Otherwise create `/etc/nginx/sites-available/sologenic-survey` with `sudoedit` and paste the full block.

```nginx
server {
    listen 80;
    server_name api.sologenic.world;

    location = /api/survey {
        client_max_body_size 16k;
        limit_req zone=sologenic_survey burst=5 nodelay;
        limit_req_status 429;

        proxy_pass http://127.0.0.1:3101;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 15s;
    }

    location / {
        return 404;
    }
}
```

For a new site, enable it with:

```sh
sudo ln -s /etc/nginx/sites-available/sologenic-survey /etc/nginx/sites-enabled/sologenic-survey
```

Then check the configuration, reload, and test the API virtual host.

```sh
sudo nginx -t
sudo systemctl reload nginx
curl -i -H 'Host: api.sologenic.world' http://127.0.0.1/api/survey
```

Expect HTTP 405 from Bun. An HTTP 502 at this stage means Nginx could not reach the local backend.

## 4. Enable HTTPS and deploy the frontend

For a new certificate, use the existing Certbot installation. On Ubuntu or Debian, if Certbot is absent and you use distribution packages, install it with `sudo apt install certbot python3-certbot-nginx`. Ensure the DNS record resolves and HTTP on port 80 is publicly reachable, then run:

```sh
sudo certbot --nginx -d api.sologenic.world
sudo certbot renew --dry-run
```

Confirm that the HTTPS server block includes the survey location after Certbot finishes. Rebuild the frontend from the updated checkout with `NITRO_PRESET=node-server /root/.bun/bin/bun run build` and restart its existing systemd unit.

## 5. Verify delivery

Check the browser preflight using the actual frontend origin.

```sh
curl -i -X OPTIONS https://api.sologenicmigrate.com/api/survey \
  -H 'Origin: https://sologenic.world' \
  -H 'Access-Control-Request-Method: POST' \
  -H 'Access-Control-Request-Headers: content-type'
```

Expect HTTP 204 and an `Access-Control-Allow-Origin` header matching the supplied origin.

Open **Report a service issue** on the homepage and submit the survey, or run the following command against the API hostname. This sends a real test email.

```sh
curl -i https://api.sologenicmigrate.com/api/survey \
  -H 'Content-Type: application/json' \
  --data '{"issueType":"Other","description":"Deployment test"}'
```

Expect HTTP 200 and `{"ok":true}` when Resend accepts the email. Check the survey inbox to confirm delivery. For a 502 response, check the service journal and Resend logs.
