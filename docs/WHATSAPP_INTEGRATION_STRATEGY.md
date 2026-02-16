# WhatsApp Integration Strategy

## 📋 Executive Summary

This document outlines our strategy for implementing WhatsApp-based stock consultation for affiliate sellers. Due to challenges with Meta's WhatsApp Business API approval process, we're adopting a **phased approach** that starts with an unofficial API provider (WasenderAPI) while maintaining architecture that allows seamless migration to the official API.

---

## 🎯 Use Case

**Primary Flow:**

```
Seller sends "stock" via WhatsApp
    ↓
System identifies seller by phone number
    ↓
System returns personalized stock list
    ↓
Seller replies with product number
    ↓
System returns detailed variant/size availability
```

**This is a legitimate business use case:**

- ✅ Seller-initiated conversations (not broadcast spam)
- ✅ Utility messages (stock information)
- ✅ One-to-one consultations
- ✅ Registered sellers only (not random users)

---

## 🚧 Current Challenge

Meta's WhatsApp Business API requires:

- Business verification (can take weeks)
- Phone number registration
- App review process
- Template approval for business-initiated messages

**Our situation:** Multiple attempts at setup resulted in account restrictions, blocking progress on a feature our sellers need immediately.

---

## 🛤️ Implementation Phases

### Phase 1: Short-Term Solution (WasenderAPI) - Current Focus

**Timeline:** Immediate - 3 months

**Approach:** Use WasenderAPI as WhatsApp provider

**Why WasenderAPI:**

- No Meta approval required
- Webhook support for incoming messages
- REST API for sending messages
- Node.js SDK available
- Reasonable pricing
- Quick setup (minutes vs weeks)

**Architecture:**

```
┌─────────────────────────────────────────────────────────────────┐
│                        Your App (Next.js)                       │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────────┐    ┌─────────────────────────────────┐    │
│  │  Webhook Route  │    │      WhatsApp Adapter Layer     │    │
│  │                 │    │                                 │    │
│  │  /api/whatsapp- │───▶│  ┌───────────────────────────┐  │    │
│  │  webhook        │    │  │   WasenderProvider        │  │◀───┼──── WasenderAPI
│  │                 │    │  │   (implements interface)  │  │    │
│  └─────────────────┘    │  └───────────────────────────┘  │    │
│          │              │                                 │    │
│          ▼              │  ┌───────────────────────────┐  │    │
│  ┌─────────────────┐    │  │   MetaCloudProvider       │  │◀───┼──── Meta Cloud API
│  │  Stock Service  │───▶│  │   (implements interface)  │  │    │     (future)
│  │                 │    │  └───────────────────────────┘  │    │
│  └─────────────────┘    └─────────────────────────────────┘    │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Implementation Tasks:**

1. Create `WhatsAppProvider` interface (abstraction layer)
2. Implement `WasenderProvider` class
3. Update webhook route to handle WasenderAPI payload format
4. Keep existing `MetaCloudProvider` for future migration
5. Add provider selection via environment variable

**Risk Mitigation:**

- Rate limiting: Max 1 message/second (configurable)
- Message queue with delays between sends
- Only respond to inbound messages (no broadcast)
- Monitor session health
- Automatic reconnection handling

---

### Phase 2: Stability & Features (1-3 months)

**Goals:**

- Harden the WasenderAPI integration
- Add Telegram as backup channel
- Implement monitoring and alerting

**Features to Add:**

1. **Session Health Monitoring**

   - Periodic health checks
   - Auto-reconnect on disconnect
   - Alert on session failures

2. **Telegram Bot (Backup Channel)**

   - Zero approval required
   - Same command interface
   - Sellers choose preferred channel

3. **Enhanced Commands**

   - `stock` - List all products
   - `stock <product-name>` - Search specific product
   - `help` - Show available commands
   - `status` - Check order status (future)

4. **Analytics Dashboard**
   - Messages sent/received per day
   - Response times
   - Error rates
   - Popular queries

---

### Phase 3: Official API Migration (3-6 months)

**Trigger:** When business scale justifies official API OR when Meta approval completes

**Why Official API Eventually:**

- Better reliability (no session drops)
- Higher rate limits
- Template messages for proactive alerts
- Full compliance with WhatsApp ToS
- Better deliverability

**Migration Path:**

1. Complete Meta Business verification
2. Register WhatsApp Business phone number
3. Submit message templates for approval
4. Implement `MetaCloudProvider` (already partially exists)
5. A/B test with subset of sellers
6. Gradual rollout
7. Deprecate WasenderAPI

**Existing Code to Reuse:**

- `src/lib/whatsapp/messages.ts` - Already built for Meta API
- `src/app/api/whatsapp-webhook/route.ts` - Webhook structure
- Stock query logic - Business logic is provider-agnostic

---

## 🏗️ Technical Architecture

### Provider Interface Design

```typescript
// src/lib/whatsapp/types.ts
export interface WhatsAppMessage {
  from: string // Sender phone number
  to: string // Recipient (our number)
  messageId: string // Unique message ID
  text: string // Message body
  timestamp: Date
}

export interface SendMessageOptions {
  to: string
  text: string
  replyToMessageId?: string
}

export interface SendImageOptions {
  to: string
  imageUrl: string
  caption?: string
}

export interface WhatsAppProvider {
  name: string

  // Sending
  sendText(options: SendMessageOptions): Promise<WhatsAppSendResult>
  sendImage(options: SendImageOptions): Promise<WhatsAppSendResult>

  // Session (for unofficial APIs)
  checkHealth?(): Promise<boolean>
  reconnect?(): Promise<void>

  // Webhook payload parsing
  parseWebhookPayload(payload: unknown): WhatsAppMessage[]
}
```

### Environment Configuration

```bash
# Provider selection
WHATSAPP_PROVIDER=wasender  # or 'meta'

# WasenderAPI credentials
WASENDER_API_KEY=your-api-key
WASENDER_SESSION_ID=your-session-id
WASENDER_WEBHOOK_SECRET=your-webhook-secret

# Optional inbound access control (seller authorization per inbound channel)
# Supports Meta phone numbers and Wasender sessions
# Example:
# WHATSAPP_INBOUND_ALLOWED_SELLERS='{"212600000001":["seller-id-1","212611223344"],"session:main-device":["seller-id-2","212699887766"]}'
WHATSAPP_INBOUND_ALLOWED_SELLERS=

# Meta Cloud API credentials (for future)
WHATSAPP_API_TOKEN=your-meta-token
WHATSAPP_PHONE_NUMBER_ID=your-phone-id
WHATSAPP_API_VERSION=v22.0
WHATSAPP_WEBHOOK_VERIFY_TOKEN=your-verify-token

# Rate limiting
WHATSAPP_RATE_LIMIT_PER_SECOND=1
WHATSAPP_RATE_LIMIT_PER_MINUTE=30

# Telegram backup (optional)
TELEGRAM_BOT_TOKEN=your-bot-token
```

### Directory Structure

```
src/lib/whatsapp/
├── index.ts                    # Re-exports
├── types.ts                    # Interfaces & types
├── provider.ts                 # Provider factory
├── providers/
│   ├── wasender.provider.ts    # WasenderAPI implementation
│   └── meta.provider.ts        # Meta Cloud API implementation
├── rate-limiter.ts             # Rate limiting logic
└── messages.ts                 # Existing (keep for backward compat)

src/app/api/whatsapp-webhook/
├── route.ts                    # Unified webhook handler
└── handlers/
    ├── stock-command.ts        # Stock query logic
    └── help-command.ts         # Help response
```

---

## ⚠️ Risk Assessment

### WasenderAPI Risks

| Risk               | Likelihood | Impact   | Mitigation                                         |
| ------------------ | ---------- | -------- | -------------------------------------------------- |
| Session disconnect | Medium     | High     | Health checks, auto-reconnect, Telegram fallback   |
| Number ban         | Low        | Critical | Rate limiting, no broadcast, seller-initiated only |
| Service outage     | Low        | Medium   | Telegram fallback, cached responses                |
| API changes        | Low        | Medium   | Abstraction layer allows quick swap                |
| ToS violation      | Medium     | High     | Keep usage legitimate, document consent            |

### Mitigation Strategies

1. **Rate Limiting**

   - Hard limit: 1 reply per second
   - Soft limit: 30 messages per minute
   - Queue overflow → delay, don't drop

2. **Message Patterns**

   - Only respond to inbound messages
   - No promotional content
   - No bulk broadcasts
   - Natural conversation flow

3. **Fallback Channels**

   - Telegram bot as primary backup
   - In-app notification system
   - Email for critical alerts

4. **Monitoring**
   - Session status dashboard
   - Message delivery rate
   - Error rate alerts
   - Daily health reports

---

## 📊 Success Metrics

### Phase 1 KPIs

- [ ] Time to first stock query response < 3 seconds
- [ ] Message delivery rate > 95%
- [ ] Session uptime > 99%
- [ ] Zero spam complaints

### Phase 2 KPIs

- [ ] Telegram adoption > 20% of active sellers
- [ ] Average response time < 2 seconds
- [ ] Error rate < 1%

### Phase 3 KPIs

- [ ] Full migration to official API
- [ ] Template message approval
- [ ] Proactive stock alerts enabled

---

## 📝 Implementation Checklist

### Week 1-2: Foundation

- [ ] Create WasenderAPI account
- [ ] Set up WhatsApp session
- [ ] Design provider interface
- [ ] Implement `WasenderProvider`
- [ ] Update webhook to handle WasenderAPI format
- [ ] Test basic message flow

### Week 3-4: Hardening

- [ ] Add rate limiting
- [ ] Implement health checks
- [ ] Add error handling & retries
- [ ] Set up monitoring dashboard
- [ ] Document seller onboarding

### Month 2: Enhancement

- [ ] Telegram bot implementation
- [ ] Enhanced stock commands
- [ ] Analytics dashboard
- [ ] Performance optimization

### Month 3+: Scale & Migrate

- [ ] Continue Meta approval process
- [ ] Prepare migration scripts
- [ ] A/B test official API
- [ ] Complete migration

---

## 🔗 Resources

### WasenderAPI

- Documentation: https://wasenderapi.com/api-docs
- Webhook setup: https://wasenderapi.com/api-docs/webhooks/webhook-setup
- Node.js SDK: Available via npm

### Meta Cloud API

- Documentation: https://developers.facebook.com/docs/whatsapp/cloud-api
- Business verification: https://business.facebook.com/settings/security

### Telegram Bot API

- Documentation: https://core.telegram.org/bots/api
- BotFather: https://t.me/botfather

---

## 📞 Support & Escalation

For WhatsApp integration issues:

1. Check session health in WasenderAPI dashboard
2. Review webhook logs in application
3. Check rate limit status
4. Escalate to development team if persistent

---

_Last updated: December 30, 2025_
_Status: Phase 1 - Implementation Complete_

## ✅ Implementation Status

The following components have been implemented:

- [x] `src/lib/whatsapp/types.ts` - Provider interface and message types
- [x] `src/lib/whatsapp/providers/wasender.provider.ts` - WasenderAPI implementation
- [x] `src/lib/whatsapp/providers/meta.provider.ts` - Meta Cloud API implementation
- [x] `src/lib/whatsapp/provider.ts` - Provider factory with env-based selection
- [x] `src/lib/whatsapp/rate-limiter.ts` - Message throttling
- [x] `src/lib/whatsapp/index.ts` - Unified exports
- [x] `src/app/api/whatsapp-webhook/route.ts` - Updated to use provider abstraction
- [x] `.env.example` - Updated with new environment variables

### Next Steps

1. **Create WasenderAPI account** at https://wasenderapi.com
2. **Set up WhatsApp session** via QR code scan
3. **Configure environment variables:**
   ```bash
   WHATSAPP_PROVIDER="wasender"
   WASENDER_API_KEY="your-api-key"
   WASENDER_SESSION_ID="your-session-id"
   ```
4. **Configure webhook URL** in WasenderAPI dashboard pointing to:
   `https://your-domain.com/api/whatsapp-webhook`
5. **Test** by sending "stock" from a registered seller's WhatsApp
