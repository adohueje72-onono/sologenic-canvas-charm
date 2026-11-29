# Deploy the survey API

The homepage posts one selected issue type and a description to `https://api.sologenic.world/api/survey`. Nginx forwards that path to Bun on `127.0.0.1:3101`. The frontend continues to run from `.output/server/index.mjs`.

## 1. Configure Resend

Verify a sending domain in Resend and create an API key with sending access. Set the sender to an address on that domain and the recipient to the inbox that should receive survey submissions. [Resend sending domains](https://resend.com/docs/dashboard/domains/introduction)

On the server, create a root-only environment file.

```sh
sudo install -m 600 /dev/null /etc/sologenic-survey.env
sudoedit /etc/sologenic-survey.env
```

```ini
RESEND_API_KEY=re_replace_me
SURVEY_FROM_EMAIL=survey@verified-sending-domain.com
SURVEY_EMAIL=your-survey-inbox@example.com
SURVEY_ALLOWED_ORIGINS=https://sologenic.world,https://www.sologenic.world
```

Keep this file on the server. On subsequent edits, use `sudoedit` directly to preserve the existing settings.

## 2. Install and start the backend service

Deploy the updated checkout to `/root/sologenic-canvas-charm`, then run:

```sh
cd /root/sologenic-canvas-charm
sudo install -m 644 backend/sologenic-survey.service /etc/systemd/system/sologenic-survey.service
sudo systemctl daemon-reload
sudo systemctl enable --now sologenic-survey
sudo systemctl status sologenic-survey --no-pager
sudo journalctl -u sologenic-survey -n 50 --no-pager
curl -i http://127.0.0.1:3101/api/survey
```

The last command should return `405 Method Not Allowed` because the endpoint accepts POST. The unit uses root by default so it can access the Bun executable and checkout under `/root`. After changing code or environment settings, run `sudo systemctl restart sologenic-survey`.

## 3. Add the Nginx route

Put this rate-limit zone in the Nginx `http` context, for example in a file under `/etc/nginx/conf.d/` if that directory is included there.

```nginx
limit_req_zone $binary_remote_addr zone=sologenic_survey:10m rate=5r/m;
```

Add the following inside the Nginx `server` block for `api.sologenic.world`. If HTTPS is already configured, edit the HTTPS block. Point the API hostname at the server and set `SURVEY_ALLOWED_ORIGINS` to the frontend origins that should be allowed to submit.

```nginx
location = /api/survey {
    client_max_body_size 16k;
    limit_req zone=sologenic_survey burst=5 nodelay;
    limit_req_status 429;

    proxy_pass http://127.0.0.1:3101;
    proxy_read_timeout 15s;
}
```

```sh
sudo nginx -t
sudo systemctl reload nginx
```

## 4. Enable HTTPS and deploy the frontend

For a new certificate, point the domain at the server and make ports 80 and 443 reachable. With Certbot and its Nginx plugin installed, run:

```sh
sudo certbot --nginx -d api.sologenic.world
sudo certbot renew --dry-run
```

Confirm that the HTTPS server block includes the survey location after Certbot finishes. Rebuild the frontend from the updated checkout with `NITRO_PRESET=node-server /root/.bun/bin/bun run build` and restart its existing systemd unit.

## 5. Verify delivery

Submit the homepage survey, or run the following command against the API hostname. This sends a real test email.

```sh
curl -i https://api.sologenic.world/api/survey \
  -H 'Content-Type: application/json' \
  --data '{"issueType":"Other","description":"Deployment test"}'
```

Expect HTTP 200 and `{"ok":true}` when Resend accepts the email. Check the survey inbox to confirm delivery. For a 502 response, check the service journal and Resend logs.
