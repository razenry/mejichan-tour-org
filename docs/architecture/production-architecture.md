# Production Architecture

```text
Internet (HTTPS 443 / HTTP 80)
          │
   ┌──────▼──────┐
   │  Caddy 2    │  Auto-TLS, Security Headers, SSE flush_interval -1
   └──────┬──────┘
          │ (internal docker network)
   ┌──────▼──────────────┐
   │  Next.js 16 App     │  Non-root standalone server (:3000)
   │  - Auth & RBAC      │  - /api/auth/*, /api/admin/*, /api/user/*
   │  - Tournament APIs  │  - Server-side tenant isolation
   │  - Realtime SSE     │  - /api/realtime (key/session guarded)
   │  - OBS Overlays     │  - /overlay/[id]/*
   └───┬──────────────┬──┘
       │              │
┌──────▼──────┐ ┌─────▼────────┐
│ PostgreSQL  │ │   Redis 7    │
│ 17 Alpine   │ │   Alpine     │
│ (Persistent)│ │ Rate Limit & │
│             │ │ Pub/Sub SSE  │
└─────────────┘ └──────────────┘
```

## Prinsip Desain Production
- **Minimal Service Surface:** Hanya menjalankan `caddy`, `app`, `postgres`, dan `redis` (tanpa worker tambahan yang tidak perlu).
- **Network Isolation:** PostgreSQL dan Redis hanya dapat diakses dari jaringan internal Docker.
- **Stateless Horizontal-Ready:** Session disimpan di PostgreSQL (`UserSession`), rate limiting dan realtime event hub mendukung Redis (`REDIS_URL`).
