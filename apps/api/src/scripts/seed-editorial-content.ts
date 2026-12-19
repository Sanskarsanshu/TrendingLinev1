import "dotenv/config";
import { Prisma, PrismaClient } from "@trendinglines/database";
import { extractPlainTextFromContentJson, estimateReadingTimeMinutes, slugify } from "../common/utils/content";
import { planRbacArticleDistribution } from "../editor/article-distribution";

interface SectionInput {
  heading?: string;
  paragraphs: string[];
  bullets?: string[];
  quote?: string;
  image?: { url: string; caption: string; credit?: string };
}

interface GalleryInput {
  url: string;
  label: string;
  caption: string;
  credit: string;
}

interface EditorialArticleSeed {
  slug: string;
  title: string;
  subtitle: string;
  excerpt: string;
  categorySlug: string;
  tags: string[];
  isBreaking?: boolean;
  isFeatured?: boolean;
  isPinned?: boolean;
  publishedAt: Date;
  coverImage: string;
  coverCaption: string;
  coverCredit: string;
  gallery: GalleryInput[];
  sections: SectionInput[];
  seedViewsCount?: number;
}

function buildComposerCompatibleContentJson(seed: EditorialArticleSeed) {
  const mdParts: string[] = [];
  const docNodes: Array<Record<string, unknown>> = [];

  for (const sec of seed.sections) {
    if (sec.heading) {
      mdParts.push(`## ${sec.heading}`);
      docNodes.push({
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: sec.heading }],
      });
    }
    for (const para of sec.paragraphs) {
      mdParts.push(para);
      docNodes.push({
        type: "paragraph",
        content: [{ type: "text", text: para }],
      });
    }
    if (sec.bullets && sec.bullets.length > 0) {
      mdParts.push(sec.bullets.map((b) => `- ${b}`).join("\n"));
      docNodes.push({
        type: "paragraph",
        content: [{ type: "text", text: sec.bullets.join("; ") }],
      });
    }
    if (sec.quote) {
      mdParts.push(`> ${sec.quote}`);
      docNodes.push({
        type: "blockquote",
        content: [{ type: "text", text: sec.quote }],
      });
    }
    if (sec.image?.url) {
      mdParts.push(`![${sec.image.caption}](${sec.image.url})`);
      docNodes.push({
        type: "image",
        attrs: { src: sec.image.url, alt: sec.image.caption },
      });
    }
  }

  return {
    type: "doc",
    format: "editorial-structured",
    rawMarkdown: mdParts.join("\n\n"),
    coverImage: seed.coverImage,
    coverCaption: seed.coverCaption,
    coverCredit: seed.coverCredit,
    gallery: seed.gallery,
    sections: seed.sections,
    content: docNodes,
  };
}

const EDITORIAL_ARTICLES: EditorialArticleSeed[] = [
  // ================= WORLD (1) =================
  {
    slug: "global-leaders-convene-climate-grid-compact",
    title: "Global Leaders Convene for Clean-Grid & Climate Infrastructure Compact",
    subtitle:
      "Delegates from 44 nations commit to cross-border transmission corridors, shared reserve pooling, and verifiable industrial decarbonization metrics.",
    excerpt:
      "Ministers and grid operators agreed on standardized cross-border financing rules designed to accelerate utility-scale storage and slash renewable curtailment.",
    categorySlug: "world",
    tags: ["Climate", "Infrastructure", "Energy", "Policy"],
    isBreaking: true,
    isFeatured: true,
    isPinned: true,
    publishedAt: new Date("2026-12-17T08:30:00Z"),
    coverImage:
      "https://images.unsplash.com/photo-1509391366360-2e959784a276?auto=format&fit=crop&w=1600&q=85",
    coverCaption:
      "Utility-scale photovoltaic arrays feeding newly synchronized regional balancing corridors.",
    coverCredit: "TrendingLines Visual Desk / Geneva Summit Dispatch",
    gallery: [
      {
        url: "https://images.unsplash.com/photo-1509391366360-2e959784a276?auto=format&fit=crop&w=1600&q=85",
        label: "Solar Array Corridor",
        caption: "Utility-scale photovoltaic arrays feeding regional balancing corridors.",
        credit: "Geneva Energy Visual Desk",
      },
      {
        url: "https://images.unsplash.com/photo-1466611653911-95081537e5b7?auto=format&fit=crop&w=1400&q=85",
        label: "Offshore Wind Dispatch",
        caption: "Coastal wind turbines integrated under cross-border dispatch rules.",
        credit: "North Sea Telemetry Pool",
      },
      {
        url: "https://images.unsplash.com/photo-1473341304170-971dccb5ac1e?auto=format&fit=crop&w=1400&q=85",
        label: "HVDC Interconnectors",
        caption: "High-voltage interconnector corridors linking neighboring grid zones.",
        credit: "ASEAN Infrastructure Review",
      },
    ],
    sections: [
      {
        heading: "Binding Cross-Border Interconnector Financing",
        paragraphs: [
          "Energy ministers and sovereign development banks concluded three days of negotiations in Geneva with a binding framework to finance cross-border high-voltage direct current interconnectors across South Asia, Europe, and ASEAN corridors.",
          "Unlike earlier non-binding pledges, the Geneva compact ties concessional capital disbursements directly to quarterly grid curtailment reductions, sub-second frequency telemetry sharing, and harmonized permitting timelines across neighboring jurisdictions.",
        ],
        image: {
          url: "https://images.unsplash.com/photo-1466611653911-95081537e5b7?auto=format&fit=crop&w=1400&q=85",
          caption:
            "Coastal wind generation parks will share dynamic reserve capacity across borders under the Geneva compact.",
          credit: "TrendingLines Energy Desk",
        },
      },
      {
        heading: "Solving the Curtailment & Evening Ramp Bottleneck",
        paragraphs: [
          "Transmission bottlenecks—rather than solar module or turbine manufacturing capacity—have become the decisive constraint on renewable deployment. Interconnecting neighboring balancing regions flattens solar midday surpluses and evening peak ramps simultaneously.",
          "System operators participating in the pact committed to publishing standardized 15-minute congestion shadow prices so utility-scale battery developers can co-locate storage where grid marginal stress is highest.",
        ],
        bullets: [
          "Standardized cross-border transmission tariff settlement across 44 signatories",
          "Shared 4-hour and 8-hour grid battery procurement pools for emerging balancing areas",
          "Open-access congestion telemetry published in standardized JSON/IEC formats",
        ],
        quote:
          "Transmission is the quiet backbone of the energy transition—without shared corridors, clean electrons stay stranded.",
      },
      {
        heading: "What Comes Next for Institutional Green Capital",
        paragraphs: [
          "Infrastructure debt desks expect the first tranche of sovereign green-grid project bonds to clear in early Q1, establishing an investment-grade benchmark yield curve dedicated exclusively to regulated cross-border transmission corridors.",
        ],
      },
    ],
    seedViewsCount: 18,
  },

  // ================= TECHNOLOGY (8 — Anjali Mishra RBAC Desk) =================
  {
    slug: "open-weights-inference-efficiency-benchmark",
    title: "The Future of Edge AI Inference & Sovereign Compute Clusters",
    subtitle:
      "Why quantized small language models and regional inference fabrics are reshaping enterprise software economics and data sovereignty.",
    excerpt:
      "Engineering teams are shifting away from monolithic cloud endpoints toward verifiable, low-latency regional inference nodes running inside local compliance boundaries.",
    categorySlug: "technology",
    tags: ["AI", "Infrastructure", "Cloud", "Compilers"],
    isBreaking: true,
    isFeatured: true,
    publishedAt: new Date("2026-12-18T11:15:00Z"),
    coverImage:
      "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1600&q=85",
    coverCaption:
      "High-density sovereign compute racks inside a regional low-latency inference colocation hall.",
    coverCredit: "TrendingLines Compute Infrastructure Desk",
    gallery: [
      {
        url: "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1600&q=85",
        label: "Sovereign Racks",
        caption: "Regional sovereign compute clusters running quantized FP8 inference.",
        credit: "Compute Systems Lab",
      },
      {
        url: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1400&q=85",
        label: "Silicon Interconnect",
        caption: "Custom interconnects reducing memory-bandwidth stalls.",
        credit: "Hardware Benchmark Pool",
      },
      {
        url: "https://images.unsplash.com/photo-1597852074816-d933c7d2b988?auto=format&fit=crop&w=1400&q=85",
        label: "Edge Colocation",
        caption: "Thermal-managed inference blades inside low-PUE edge facilities.",
        credit: "Cloud Telemetry Archive",
      },
    ],
    sections: [
      {
        heading: "Utilization Economics Over Raw Parameter Counts",
        paragraphs: [
          "Over the past eighteen months, memory-bandwidth utilization—not raw frontier parameter count—has dictated real-world AI unit economics. Product teams running structured classification, compliance extraction, and customer workflows increasingly pair 7B–14B quantized weights with deterministic retrieval pipelines.",
          "With continuous batching, speculative decoding, and paged KV-cache allocators, commodity dual-GPU edge nodes now sustain sub-45ms time-to-first-token at a fraction of legacy metered API bills.",
        ],
        image: {
          url: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1400&q=85",
          caption:
            "Memory-bandwidth efficiency and FP8 kernel fusion have emerged as the primary levers behind sub-50ms inference.",
          credit: "TrendingLines Hardware Desk",
        },
      },
      {
        heading: "Data Residency, Auditability, and Cost Discipline",
        paragraphs: [
          "As sectoral privacy rules tighten across banking, healthcare, and newsrooms, running inference inside private VPC boundaries gives engineering teams deterministic latency alongside tamper-evident request telemetry.",
        ],
        bullets: [
          "34% lower watt-hours per million tokens under FP8 quantization",
          "Sub-45ms time-to-first-token on regional tier-2 edge colocation clusters",
          "Cryptographic payload attestation and zero third-party prompt retention",
        ],
        quote:
          "The winning inference architecture in 2027 isn't the largest centralized cluster—it's the one closest to verified domain memory.",
      },
      {
        heading: "Production Deployment Checklists for Teams",
        paragraphs: [
          "Architects migrating workloads into sovereign inference clusters emphasize pinned container digests, automated eval harnesses before weight swaps, and strict fallback circuit breakers during regional peak surges.",
        ],
      },
    ],
    seedViewsCount: 22,
  },
  {
    slug: "zero-trust-api-gateways-for-multi-portal-newsrooms",
    title: "Zero-Trust API Gateways for Multi-Portal Newsrooms",
    subtitle:
      "How server-side RBAC, rotating refresh families, and transactional outboxes eliminate editorial security drift.",
    excerpt:
      "Modern multi-portal publishing platforms separate public reader traffic, editorial studios, and admin controls using short-lived JWTs and cryptographic audit trails.",
    categorySlug: "technology",
    tags: ["Security", "API", "Architecture", "RBAC"],
    isFeatured: true,
    publishedAt: new Date("2026-12-18T09:00:00Z"),
    coverImage:
      "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=1600&q=85",
    coverCaption:
      "Zero-trust verification boundaries isolating reader, editorial, and super-admin routes on a unified API core.",
    coverCredit: "TrendingLines Security Engineering",
    gallery: [
      {
        url: "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=1600&q=85",
        label: "API Boundary",
        caption: "Layered request inspection and token verification pipeline.",
        credit: "Platform Security Desk",
      },
      {
        url: "https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=1400&q=85",
        label: "Access Telemetry",
        caption: "Append-only audit logging across editorial publish and moderation events.",
        credit: "Security Operations Archive",
      },
    ],
    sections: [
      {
        heading: "Why Single-Token Auth Fails High-Velocity Newsrooms",
        paragraphs: [
          "High-traffic digital newsrooms face an asymmetric threat surface: public reader endpoints absorb millions of unauthenticated hits while editorial and administrative consoles hold high-impact publishing privileges.",
          "Treating role boundaries as frontend route guards alone leaves platforms exposed to horizontal privilege escalation. Zero-trust publishing architectures evaluate JWT role claims, MFA state, and category assignments on every backend request.",
        ],
      },
      {
        heading: "Category-Scoped RBAC & Rotating Session Families",
        paragraphs: [
          "Under scoped editorial access control, a Technology correspondent can draft, schedule, and publish inside Technology without ever mutating Health, Politics, or Finance stories owned by other desks.",
          "HttpOnly rotating refresh tokens with automatic reuse detection ensure stolen cookies immediately revoke the compromised token family without disrupting legitimate sessions on other devices.",
        ],
        bullets: [
          "Strict category-level RBAC enforced in backend service guards before database mutations",
          "Double-submit CSRF protection paired with SameSite HttpOnly refresh cookies",
          "Transactional outbox guarantees reliable push, email, and in-app alert delivery",
        ],
        quote:
          "Editorial velocity only scales sustainably when authorization boundaries live inside the database transaction layer.",
      },
      {
        heading: "Observable Audit Trails Without Performance Tax",
        paragraphs: [
          "Every publish transition, breaking-news flag, permission update, and account revocation writes an immutable audit entry asynchronously indexed for fast forensic compliance reviews.",
        ],
      },
    ],
    seedViewsCount: 15,
  },
  {
    slug: "the-role-of-artificial-intelligence-in-modern-business",
    title: "The Role of Artificial Intelligence in Modern Business",
    subtitle:
      "Inside enterprise shifts from experimental chatbots toward integrated workflow automation, forecasting, and verified decision support.",
    excerpt:
      "Practical enterprise deployments now prioritize measurable cycle-time compression, deterministic guardrails, and clean ERP data pipelines over generic chat interfaces.",
    categorySlug: "technology",
    tags: ["AI", "Enterprise", "Automation", "Strategy"],
    publishedAt: new Date("2026-12-17T16:40:00Z"),
    coverImage:
      "https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=1600&q=85",
    coverCaption:
      "Applied machine intelligence embedded inside inventory, underwriting, and customer escalation workflows.",
    coverCredit: "TrendingLines Enterprise Tech",
    gallery: [
      {
        url: "https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=1600&q=85",
        label: "Workflow Copilot",
        caption: "Structured workflow orchestration replacing manual spreadsheet reconciliation.",
        credit: "Enterprise Systems Review",
      },
      {
        url: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1400&q=85",
        label: "Global Operations",
        caption: "Demand-sensing telemetry synchronized across regional warehouses.",
        credit: "Supply Chain Intelligence",
      },
    ],
    sections: [
      {
        heading: "Moving Beyond Standalone Chat Wrappers",
        paragraphs: [
          "Across mid-market manufacturers, logistics operators, and SaaS finance teams, standalone chat portals have given way to invisible background agents wired directly into invoicing, procurement, and anomaly-detection queues.",
          "Rather than asking employees to copy-paste context across tabs, modern deployments run schema-validated extraction pipelines that flag variance thresholds with cited source documents.",
        ],
      },
      {
        heading: "Measurable ROI: Inventory, Finance & Support Triage",
        paragraphs: [
          "Finance controllers report steep reductions in manual invoice reconciliation times when OCR and rule-verified language models cross-check purchase orders against customs manifests before human sign-off.",
        ],
        bullets: [
          "Human-in-the-loop approval thresholds calibrated by dollar exposure",
          "Hybrid probabilistic + deterministic tax and compliance validation",
          "Zero unverified model outputs committed directly to ledgers",
        ],
        quote:
          "The most valuable enterprise AI tools look less like assistants and more like reliable compilers for unstructured documents.",
      },
      {
        heading: "Governance & Upskilling Imperatives",
        paragraphs: [
          "Companies capturing sustained productivity gains invest heavily in data hygiene, prompt-regression testing, and cross-functional operator training so domain leads own model calibration.",
        ],
      },
    ],
    seedViewsCount: 19,
  },
  {
    slug: "indias-semiconductor-fab-corridors-commercial-wafer-packaging",
    title: "India's Semiconductor Fab Corridors Enter Commercial Wafer Packaging",
    subtitle:
      "OSAT assembly and compound-silicon lines in Gujarat and Assam complete pilot qualification for automotive power and telecom chips.",
    excerpt:
      "Early out-sourced semiconductor assembly and test lines hit yield milestones, drawing domestic electronics OEMs into multi-year packaging commitments.",
    categorySlug: "technology",
    tags: ["Semiconductors", "Manufacturing", "Hardware", "India Tech"],
    isBreaking: true,
    isFeatured: true,
    publishedAt: new Date("2026-12-18T14:20:00Z"),
    coverImage:
      "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1600&q=85",
    coverCaption:
      "Cleanroom wafer inspection and flip-chip packaging tooling inside India's emerging semiconductor corridor.",
    coverCredit: "TrendingLines Hardware Desk",
    gallery: [
      {
        url: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1600&q=85",
        label: "Wafer Inspection",
        caption: "Cleanroom optical inspection along advanced substrate lines.",
        credit: "Hardware Desk",
      },
      {
        url: "https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=1400&q=85",
        label: "Test Automation",
        caption: "Automated thermal stress validation rigs for EV power modules.",
        credit: "Industrial Silicon Pool",
      },
    ],
    sections: [
      {
        heading: "From Policy Incentives to Qualified Cleanroom Runs",
        paragraphs: [
          "Following three years of capital equipment installation, ultrapure water commissioning, and cleanroom certification, domestic semiconductor assembly and test facilities in Dholera and Morigaon have transitioned from construction into commercial qualification lots.",
          "Initial production lines prioritize power-management ICs, automotive gate drivers, and 5G radio-frequency modules—segments with durable domestic demand from EV two-wheelers and telecom base-station integrators.",
        ],
      },
      {
        heading: "Localizing Substrates, Gases, and Design Verification",
        paragraphs: [
          "Equipment vendors note that long-term competitiveness hinges not just on lithography tools, but on localized specialty gases, lead frames, and university-linked failure-analysis laboratories capable of closing design debug loops locally.",
        ],
        bullets: [
          "Wire-bond and flip-chip QFN packages qualified under AEC-Q100 automotive stress grades",
          "24/7 uninterrupted ultra-low-harmonic power and closed-loop water recycling",
          "Direct integration with Bengaluru and Hyderabad fabless RTL design teams",
        ],
        quote:
          "Packaging is the pragmatic bridge that turns regional engineering talent into physical silicon revenue.",
      },
      {
        heading: "Export Opportunities in Resilient Supply Chains",
        paragraphs: [
          "Global automotive Tier-1 suppliers seeking dual-region resilience have begun onboarding Indian OSAT capacity as qualified secondary packaging sites ahead of 2027 model-year allocations.",
        ],
      },
    ],
    seedViewsCount: 16,
  },
  {
    slug: "post-quantum-tls-sovereign-payment-switches",
    title: "Post-Quantum TLS Adoption Accelerates Across Sovereign Payment Switches",
    subtitle:
      "Clearing gateways adopt hybrid ML-KEM key encapsulation to defend real-time settlement telemetry against harvest-now, decrypt-later threats.",
    excerpt:
      "Financial infrastructure architects benchmark hybrid post-quantum handshakes with negligible latency overhead on existing hardware security modules.",
    categorySlug: "technology",
    tags: ["Cybersecurity", "Cryptography", "Payments", "Infrastructure"],
    publishedAt: new Date("2026-12-16T10:00:00Z"),
    coverImage:
      "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=1600&q=85",
    coverCaption:
      "Lattice-based hybrid key exchange protecting interbank clearing channels without breaking legacy TLS compatibility.",
    coverCredit: "TrendingLines Security Research",
    gallery: [
      {
        url: "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=1600&q=85",
        label: "Cryptographic Fabric",
        caption: "Hybrid ML-KEM + X25519 TLS handshakes running in active production gateways.",
        credit: "Cryptography Watch",
      },
    ],
    sections: [
      {
        heading: "Neutralizing Harvest-Now, Decrypt-Later Risk",
        paragraphs: [
          "Even though fault-tolerant quantum computers capable of breaking RSA-2048 remain years away, long-lived financial settlement records captured in transit today could be decrypted once cryptographically relevant hardware arrives.",
          "Payment network operators have accelerated migrations to NIST-standardized hybrid key encapsulation (`X25519MLKEM768`) inside TLS 1.3 edge terminators.",
        ],
      },
      {
        heading: "Benchmarking Packet Overhead in Real-Time Banking",
        paragraphs: [
          "Early concerns that larger post-quantum public keys would trigger TCP handshake fragmentation proved manageable once ingress proxies tuned initial congestion windows.",
        ],
        bullets: [
          "Under 1.8ms median handshake overhead across regional clearing PoPs",
          "Hybrid construction preserves classical X25519 security if any new assumption weakens",
          "Automated certificate inventory discovery identifies legacy RSA internal mTLS hops",
        ],
        quote:
          "Crypto-agility—the ability to swap primitives cleanly without rewriting applications—is now an executive resilience metric.",
      },
      {
        heading: "Roadmap Toward Signed Payment Tokens",
        paragraphs: [
          "HSM firmware updates slated for 2027 expand hardware-accelerated ML-DSA signature verification to offline smart-card and CBDC escrow terminals.",
        ],
      },
    ],
    seedViewsCount: 11,
  },
  {
    slug: "optical-interconnects-cut-ai-datacenter-power",
    title: "Open-Source Optical Interconnects Slash AI Data Center Energy Use by 34%",
    subtitle:
      "Co-packaged silicon photonics replace power-hungry copper cables between GPU racks while doubling inter-node bandwidth density.",
    excerpt:
      "Open hardware consortia publish reference board schematics for liquid-cooled optical backplanes designed to eliminate copper attenuation limits.",
    categorySlug: "technology",
    tags: ["Photonics", "Data Centers", "Open Hardware", "AI"],
    publishedAt: new Date("2026-12-15T13:15:00Z"),
    coverImage:
      "https://images.unsplash.com/photo-1597852074816-d933c7d2b988?auto=format&fit=crop&w=1600&q=85",
    coverCaption:
      "Silicon photonics optical transceivers linking high-density compute pods with lower thermal waste.",
    coverCredit: "TrendingLines Systems Lab",
    gallery: [
      {
        url: "https://images.unsplash.com/photo-1597852074816-d933c7d2b988?auto=format&fit=crop&w=1600&q=85",
        label: "Optical Backplane",
        caption: "Liquid-cooled optical interconnects replacing heavy copper trunking.",
        credit: "Systems Architecture Archive",
      },
    ],
    sections: [
      {
        heading: "Hitting the Copper Energy Wall in Dense Racks",
        paragraphs: [
          "At 200G per electrical lane, passive copper cables struggle beyond a single meter without energy-intensive retimer chips. Those signal amplifiers rapidly consume power budgets and dump heat directly into switch bays.",
          "Co-packaged silicon photonics moves laser modulation millimeter-close to accelerator dies, transmitting terabits over hair-thin fiber across entire data center halls.",
        ],
      },
      {
        heading: "Open Schematics Lower Vendor Lock-In",
        paragraphs: [
          "By standardizing optical link telemetry and hot-plug thermal tolerances across multiple transceiver vendors, cloud operators avoid single-supplier bottlenecks during cluster expansions.",
        ],
        bullets: [
          "34% drop in fabric switching power per terabit transferred",
          "Up to 100-meter reach enabling disaggregated memory pools across rows",
          "Diagnostic eye-margin telemetry streamed directly into cluster schedulers",
        ],
        quote:
          "Moving photons instead of pushing electrons across copper changes the physical geometry of a data center.",
      },
      {
        heading: "Adoption Inside Sovereign Research Clouds",
        paragraphs: [
          "National supercomputing facilities in Bengaluru, Zurich, and Tokyo plan pilot pods built around open optical fabric specs in upcoming procurement cycles.",
        ],
      },
    ],
    seedViewsCount: 12,
  },
  {
    slug: "on-device-slms-offline-rural-citizen-services",
    title: "On-Device Small Language Models Redefine Offline Rural Citizen Services",
    subtitle:
      "Quantized 3B multilingual voice-to-form assistants help field workers complete agri-insurance and pension filings without cellular coverage.",
    excerpt:
      "Lightweight neural speech and form-filling tools running locally on mid-range tablets bring accurate regional language support to zero-connectivity zones.",
    categorySlug: "technology",
    tags: ["Multilingual AI", "Edge Computing", "GovTech", "Accessibility"],
    isFeatured: true,
    publishedAt: new Date("2026-12-14T07:45:00Z"),
    coverImage:
      "https://images.unsplash.com/photo-1620712943543-bcc4688e7485?auto=format&fit=crop&w=1600&q=85",
    coverCaption:
      "Offline neural speech recognition and structured form validation running on commodity ARM tablets.",
    coverCredit: "TrendingLines Civic Tech Bureau",
    gallery: [
      {
        url: "https://images.unsplash.com/photo-1620712943543-bcc4688e7485?auto=format&fit=crop&w=1600&q=85",
        label: "Offline Inference",
        caption: "Zero-connectivity field tablets processing regional voice queries locally.",
        credit: "Civic Tech Archive",
      },
    ],
    sections: [
      {
        heading: "Voice-First Access Without Cloud Dependency",
        paragraphs: [
          "Hundreds of rural administrative centers face intermittent mobile backhaul right when seasonal crop insurance and scholarship deadlines peak. Cloud-only portals time out mid-form, forcing citizens into repeated trips.",
          "Newly benchmarked 3B-parameter quantized language models paired with local acoustic speech recognizers operate wholly inside 6GB RAM Android tablets, capturing structured applicant details offline and syncing cryptographically once connectivity returns.",
        ],
      },
      {
        heading: "Deterministic Schema Checks Prevent Hallucinated Entries",
        paragraphs: [
          "Unlike open-ended chat assistants, field workflows restrict model output to strict JSON key-value schemas verified visually on screen with both applicant and village coordinator before queue signing.",
        ],
        bullets: [
          "Supports 12 Indian regional languages with dialect tolerance",
          "Sub-1.5 second response time on mid-range Snapdragon/Dimensity tablets",
          "Queue-signed offline packets synchronize cleanly over intermittent 2G/4G bursts",
        ],
        quote:
          "True inclusion means intelligence works inside the clinic or panchayat hall—even when the cell tower is down.",
      },
      {
        heading: "Open Benchmarks Guide Public Procurement",
        paragraphs: [
          "State IT missions now evaluate offline speech-to-schema accuracy across real background clinic noise before signing district-wide hardware rollouts.",
        ],
      },
    ],
    seedViewsCount: 14,
  },
  {
    slug: "passkeys-hardware-attestation-replace-legacy-otps",
    title: "Developer Platform Security: Passkeys and Hardware Attestation Replace Legacy OTPs",
    subtitle:
      "WebAuthn passkeys combined with device-bound TOTP eliminate SMS SIM-swap exposure across newsrooms, fintechs, and SaaS consoles.",
    excerpt:
      "Engineering audits demonstrate a 98% drop in credential phishing incidents where cryptographic passkeys and hardware keys replace carrier SMS verification.",
    categorySlug: "technology",
    tags: ["Authentication", "WebAuthn", "Passkeys", "AppSec"],
    publishedAt: new Date("2026-12-13T11:20:00Z"),
    coverImage:
      "https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=1600&q=85",
    coverCaption:
      "Origin-bound cryptographic credentials preventing lookalike-domain phishing attacks automatically.",
    coverCredit: "TrendingLines AppSec Desk",
    gallery: [
      {
        url: "https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=1600&q=85",
        label: "WebAuthn Signing",
        caption: "Browser-enforced origin verification during passkey challenges.",
        credit: "AppSec Review",
      },
    ],
    sections: [
      {
        heading: "Why SMS Codes Never Solve Phishing Proxies",
        paragraphs: [
          "Carrier SMS delivery delays and real-time reverse-proxy phishing toolkits have rendered text-message OTPs obsolete for high-privilege publishing and treasury roles.",
          "Origin-bound WebAuthn credentials cryptographically tie every signature directly to the exact browser origin—refusing to sign challenges on spoofed lookalike domains even if a user is tricked into clicking a phishing email.",
        ],
      },
      {
        heading: "Pragmatic Migration Paths for Hybrid Teams",
        paragraphs: [
          "Platforms transitioning existing workforces maintain hardware-backed TOTP authenticator apps alongside recovery codes cleanly hashed at rest using Argon2id.",
        ],
        bullets: [
          "Phishing-resistant origin binding built natively into Chrome, Safari, Edge, and Firefox",
          "Zero dependency on fragile telecom SMS gateways for admin login verification",
          "Recovery codes hashed and single-use to prevent permanent lockouts",
        ],
        quote:
          "Security controls succeed when the safest login path is also the fastest path for engineers and editors.",
      },
      {
        heading: "Measuring Reductions in Account Takeovers",
        paragraphs: [
          "Independent platform telemetry published this quarter shows incident response teams spend dramatically fewer hours triaging credential-stuffing storms once passkeys and TOTP MFA become standard.",
        ],
      },
    ],
    seedViewsCount: 10,
  },

  // ================= HEALTH (2 — strictly on sanshu!) =================
  {
    slug: "the-future-of-healthcare-innovation-technology-and-better-care",
    title: "The Future of Healthcare Innovation: Technology and Better Care",
    subtitle:
      "Connected clinical triage, portable imaging diagnostics, and interoperable electronic health records reshape hospital responsiveness.",
    excerpt:
      "Hospitals integrating point-of-care diagnostics with standardized patient consent exchanges are cutting diagnostic delays while empowering frontline clinicians.",
    categorySlug: "health",
    tags: ["Healthcare", "Digital Health", "Clinical Tech", "Patient Care"],
    isFeatured: true,
    publishedAt: new Date("2026-12-18T06:45:00Z"),
    coverImage:
      "https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=1600&q=85",
    coverCaption:
      "Clinical teams reviewing unified diagnostic imaging and bedside patient telemetry across connected wards.",
    coverCredit: "TrendingLines Health & Medicine Desk",
    gallery: [
      {
        url: "https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=1600&q=85",
        label: "Connected Triage",
        caption: "Real-time bedside telemetry synced cleanly with attending physician stations.",
        credit: "Clinical Systems Review",
      },
      {
        url: "https://images.unsplash.com/photo-1579154204601-01588f351e67?auto=format&fit=crop&w=1400&q=85",
        label: "Lab Automation",
        caption: "Rapid diagnostic lab assays returning verified markers inside two hours.",
        credit: "Health Archive",
      },
    ],
    sections: [
      {
        heading: "Closing the Diagnostic Gap in Tier-2 & Rural Hospitals",
        paragraphs: [
          "Across community hospitals and regional referral centers, fragmented paper lab slips historically forced patients to repeat costly imaging and blood panels upon transfer.",
          "Standardized FHIR-compatible digital health exchanges now move verified radiology reports, allergy histories, and medication reconciliations immediately upon patient consent—letting emergency physicians initiate targeted care within minutes rather than hours.",
        ],
        image: {
          url: "https://images.unsplash.com/photo-1579154204601-01588f351e67?auto=format&fit=crop&w=1400&q=85",
          caption:
            "Point-of-care hematology and cardiac marker analyzers shrink emergency room waiting bottlenecks.",
          credit: "TrendingLines Health Desk",
        },
      },
      {
        heading: "Ambient Clinical Documentation Frees Bedside Time",
        paragraphs: [
          "Pilot studies across multi-specialty wards found that clinician-reviewed structured charting tools save up to 75 minutes per shift, returning direct eye-contact time between physicians, nurses, and patients.",
        ],
        bullets: [
          "Consent-gated patient record portability across public and private clinics",
          "Portable handheld ultrasound screening paired with specialist tele-review",
          "Strict clinical sign-off required before any triage summary enters the EHR",
        ],
        quote:
          "Technology earns trust in medicine only when it removes friction between the doctor and the patient.",
      },
      {
        heading: "Preventive Screening & Longitudinal Outcomes",
        paragraphs: [
          "Public health ministries tracking hypertension and early oncology registries report markedly higher follow-up adherence when digital reminders coordinate community health worker home visits.",
        ],
      },
    ],
    seedViewsCount: 17,
  },
  {
    slug: "precision-diagnostics-rural-screening",
    title: "Precision Diagnostics Cut Rural Screening Turnaround Under 4 Hours",
    subtitle:
      "Portable isothermal assays paired with solar cold-chain hubs expand early infectious and metabolic detection across district clinics.",
    excerpt:
      "Field trials spanning 140 primary health centers show 97% concordance with centralized reference laboratories while cutting patient drop-off.",
    categorySlug: "health",
    tags: ["Public Health", "Biotech", "Diagnostics", "Primary Care"],
    publishedAt: new Date("2026-12-16T09:15:00Z"),
    coverImage:
      "https://images.unsplash.com/photo-1582719471384-894fbb16e074?auto=format&fit=crop&w=1600&q=85",
    coverCaption:
      "District diagnostic teams validating rapid point-of-care isothermal assay cartridges inside solar-buffered clinics.",
    coverCredit: "TrendingLines Public Health Bureau",
    gallery: [
      {
        url: "https://images.unsplash.com/photo-1582719471384-894fbb16e074?auto=format&fit=crop&w=1600&q=85",
        label: "Microscopy & Assay Check",
        caption: "Rapid sample verification achieving 97% concordance with central labs.",
        credit: "District Health Study",
      },
      {
        url: "https://images.unsplash.com/photo-1579154204601-01588f351e67?auto=format&fit=crop&w=1400&q=85",
        label: "Cartridge Validation",
        caption: "Portable isothermal diagnostic assays deployed across district clinics.",
        credit: "Public Health Archive",
      },
    ],
    sections: [
      {
        heading: "Same-Day Confirmation Eliminates Loss-to-Follow-Up",
        paragraphs: [
          "For rural agricultural families, a three-day wait for centralized pathology results frequently meant missing a second clinic trip altogether. Clinicians across 140 participating primary health centers reported that sub-4-hour assay confirmation sharply reduced treatment drop-off.",
          "Cartridges run at constant isothermal temperatures inside briefcase-sized analyzers backed by solar battery buffers capable of sustaining 48 hours of operation without grid power.",
        ],
        image: {
          url: "https://images.unsplash.com/photo-1579154204601-01588f351e67?auto=format&fit=crop&w=1400&q=85",
          caption: "Field units achieved reference-grade accuracy across malaria, TB, and metabolic panels.",
          credit: "TrendingLines Health Desk",
        },
      },
      {
        heading: "Supply-Chain Quality & Solar Cold Hubs",
        paragraphs: [
          "Pairing lyophilized heat-stable reagents with vaccine solar cold-chain networks cut spoilage below 1.2% even during peak summer ambient temperatures above 43°C.",
        ],
        bullets: [
          "97% clinical sensitivity/specificity concordance against hub PCR labs",
          "QR-tracked reagent batches flag expired stock automatically at the clinic",
          "Barcode-linked results sync cleanly into patient SMS/clinic follow-up registries",
        ],
        quote:
          "Moving high-accuracy assays to the first point of care turns early detection from an exception into a routine morning visit.",
      },
      {
        heading: "Scaling District Hub-and-Spoke Networks",
        paragraphs: [
          "Regional medical procurement boards are finalizing multi-year service contracts guaranteeing cartridge replenishment and 24-hour swap warranties for every rural diagnostic node.",
        ],
      },
    ],
    seedViewsCount: 13,
  },

  // ================= BUSINESS (1) =================
  {
    slug: "central-banks-coordinate-instant-settlement-rails",
    title: "Central Banks Coordinate Real-Time Cross-Border Settlement Rails",
    subtitle:
      "Interlinked instant payment switches compress multi-day correspondent banking delays and hidden FX spreads into sub-10-second finality.",
    excerpt:
      "Treasury desks across six Asia-Pacific corridors completed live pilot settlements with automated FX liquidity routing under unified ISO 20022 messaging.",
    categorySlug: "business",
    tags: ["Fintech", "Banking", "Trade", "Markets"],
    isFeatured: true,
    publishedAt: new Date("2026-12-17T06:00:00Z"),
    coverImage:
      "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1600&q=85",
    coverCaption:
      "Financial clearing hubs across Asia-Pacific linking domestic fast-payment networks directly.",
    coverCredit: "TrendingLines Markets Desk",
    gallery: [
      {
        url: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1600&q=85",
        label: "Clearing District",
        caption: "Asia-Pacific clearing centers participating in multilateral rail pilots.",
        credit: "Markets Desk",
      },
      {
        url: "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=1400&q=85",
        label: "FX Liquidity Desk",
        caption: "Real-time FX liquidity routing and automated treasury telemetry.",
        credit: "Treasury Systems Pool",
      },
    ],
    sections: [
      {
        heading: "Compressing T+2 Correspondent Delays to Seconds",
        paragraphs: [
          "Cross-border B2B trade invoices and migrant remittances have long absorbed opaque correspondent fees alongside T+2 settlement windows. The newly piloted multilateral nexus links domestic fast-payment switches directly under unified ISO 20022 messaging.",
          "Treasury desks participating in the six-corridor pilot observed competitive two-way FX quotes locked prior to payment initiation, eliminating surprise intermediary deductions on the receiving side.",
        ],
        image: {
          url: "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=1400&q=85",
          caption: "Treasury desks observed instant FX quote locks across participating corridors.",
          credit: "Markets Visual Desk",
        },
      },
      {
        heading: "Atomic FX Escrow & SME Export Cashflow",
        paragraphs: [
          "By embedding payment-versus-payment escrow directly inside domestic clearing ledgers, mid-market exporters unlock trapped working capital immediately upon customs release.",
        ],
        bullets: [
          "Up-front transparent FX spread & total fee disclosure before user confirmation",
          "ISO 20022 structured invoice references cut treasury reconciliation errors",
          "Unified sanctions & AML screening completed asynchronously without stalling valid transfers",
        ],
        quote:
          "Interlinking domestic fast-payment rails achieves wholesale cross-border speed without sacrificing sovereign monetary oversight.",
      },
      {
        heading: "Commercial Rollout Timeline Across Trade Corridors",
        paragraphs: [
          "Member clearing corporations expect Tier-1 commercial banks to graduate SME trade corridors from capped pilots into full 24/7 general availability by mid-2027.",
        ],
      },
    ],
    seedViewsCount: 20,
  },

  // ================= POLITICS (1) =================
  {
    slug: "digital-transparency-act-committee-review",
    title: "Parliamentary Panel Advances Digital Transparency & AI Disclosure Rules",
    subtitle:
      "Draft legislation proposes cryptographic provenance labels for synthetic media alongside user-controlled recommendation transparency.",
    excerpt:
      "Lawmakers detailed tiered compliance obligations for large publishing platforms while explicitly safeguarding independent newsroom editorial independence.",
    categorySlug: "politics",
    tags: ["Regulation", "Privacy", "DPDPA", "Media Policy"],
    isBreaking: true,
    isFeatured: true,
    publishedAt: new Date("2026-12-16T15:30:00Z"),
    coverImage:
      "https://images.unsplash.com/photo-1541872703-74c5e44368f9?auto=format&fit=crop&w=1600&q=85",
    coverCaption:
      "Civic oversight hearings reviewing mandatory provenance labeling and editorial independence protections.",
    coverCredit: "TrendingLines Civic Bureau",
    gallery: [
      {
        url: "https://images.unsplash.com/photo-1541872703-74c5e44368f9?auto=format&fit=crop&w=1600&q=85",
        label: "Committee Hall",
        caption: "Parliamentary committee hearings on synthetic media provenance.",
        credit: "Civic Bureau",
      },
      {
        url: "https://images.unsplash.com/photo-1529107386315-e1a2ed48a620?auto=format&fit=crop&w=1400&q=85",
        label: "Legislative Review",
        caption: "Legislative review of platform audit trails and editorial safeguards.",
        credit: "Policy Desk",
      },
    ],
    sections: [
      {
        heading: "Protecting Newsroom Autonomy While Curbing Synthetic Deception",
        paragraphs: [
          "Following six months of testimony from broadcasters, independent digital publishers, and civil-society privacy advocates, the joint parliamentary committee's revised draft draws a clear legal line separating commercial ad networks from licensed journalism.",
          "Platforms exceeding 10 million monthly active users will be required to preserve C2PA-style content provenance manifests when hosting synthetic audio or video while exposing chronological, non-profiled feed toggles to every citizen.",
        ],
        image: {
          url: "https://images.unsplash.com/photo-1529107386315-e1a2ed48a620?auto=format&fit=crop&w=1400&q=85",
          caption: "Lawmakers adopted explicit safeguards distinguishing sponsored placements from newsroom reporting.",
          credit: "Policy & Civic Desk",
        },
      },
      {
        heading: "Key Provisions Inside the Revised Statutory Framework",
        paragraphs: [
          "Moderation appeals under the bill grant users timely human review and written reason codes whenever content visibility is restricted or accounts face automated suspension.",
        ],
        bullets: [
          "Explicit safe harbor for verified public-interest newsroom investigative reporting",
          "Mandatory separation and visual labeling of paid sponsored advertisements",
          "Audit-ready logs required for algorithmic account suspensions",
        ],
        quote:
          "Transparency rules work best when they illuminate ad-tech manipulation without handing censors a veto over journalists.",
      },
      {
        heading: "Next Steps Toward Floor Debate",
        paragraphs: [
          "The finalized committee report will open for technical rule-making consultations in Q1 before formal floor voting in the upcoming budget session.",
        ],
      },
    ],
    seedViewsCount: 15,
  },

  // ================= SCIENCE (1) =================
  {
    slug: "solid-state-electrolytes-endurance-breakthrough",
    title: "Next-Generation Solid-State Electrolytes Pass 2,000-Cycle Endurance Tests",
    subtitle:
      "Ceramic-polymer composite separators suppress lithium dendrite growth at ambient temperatures without bulky external stack pressure.",
    excerpt:
      "Materials researchers demonstrated 92% capacity retention after 2,000 fast-charge cycles at 25°C, clearing a critical hurdle for EV and grid commercialization.",
    categorySlug: "science",
    tags: ["Materials", "Energy Storage", "Research", "Physics"],
    publishedAt: new Date("2026-12-15T09:50:00Z"),
    coverImage:
      "https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?auto=format&fit=crop&w=1600&q=85",
    coverCaption:
      "Composite electrolyte formulation tested under prolonged ambient fast-charge cycling.",
    coverCredit: "TrendingLines Science Desk",
    gallery: [
      {
        url: "https://images.unsplash.com/photo-1532187863486-abf9dbad1b69?auto=format&fit=crop&w=1600&q=85",
        label: "Separator Synthesis",
        caption: "Ceramic-polymer separator synthesis in controlled materials labs.",
        credit: "Electrochemistry Review",
      },
      {
        url: "https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=1400&q=85",
        label: "Endurance Rig",
        caption: "Electrochemical cycling test rigs logging 2,000 fast-charge cycles.",
        credit: "Battery Materials Consortium",
      },
    ],
    sections: [
      {
        heading: "Overcoming Interfacial Delamination at Room Temperature",
        paragraphs: [
          "Rigid sulfide and oxide solid electrolytes historically required crushing multi-megapascal hydraulic clamps inside test rigs to stop electrodes from separating during volumetric expansion. At consumer ambient temperatures, interfacial voids rapidly triggered short-circuiting lithium filaments.",
          "By grading ion-conducting polymers across a porous ceramic scaffold, researchers bridged stiffness with viscoelastic resilience—maintaining tight grain contact across 2,000 3C fast-charge cycles under minimal 0.4 MPa housing pressure.",
        ],
        image: {
          url: "https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=1400&q=85",
          caption: "Automated endurance test benches tracked cell impedance over 2,000 cycles.",
          credit: "Science Visual Desk",
        },
      },
      {
        heading: "Thermal Safety Margins & Energy Density Gains",
        paragraphs: [
          "Calorimetry nail-penetration benchmarks showed zero thermal runaway propagation due to replacement of flammable carbonate liquid solvents.",
        ],
        bullets: [
          "92% capacity retention after 2,000 continuous 3C charge-discharge cycles",
          "Operates stably from -15°C to 55°C ambient chamber environments",
          "Compatible with roll-to-roll dry-electrode slot-die coating equipment",
        ],
        quote:
          "Solving room-temperature stack pressure is the step that moves solid-state cells from lab showcases onto commercial assembly lines.",
      },
      {
        heading: "Pilot Pouch Lines Scaling in Early 2027",
        paragraphs: [
          "Consortium partners are validating 20Ah multi-layer pouch prototypes with aviation and stationary grid storage integrators ahead of gigafactory tool ordering.",
        ],
      },
    ],
    seedViewsCount: 14,
  },

  // ================= ARTS & CULTURE (1) =================
  {
    slug: "civic-architecture-adaptive-timber-libraries",
    title: "Civic Architecture & Adaptive Timber Libraries in Dense Metropolises",
    subtitle:
      "Public cultural institutions are adopting modular mass-timber bays to transform urban reading rooms into acoustic community halls.",
    excerpt:
      "Architects across three continents are reimagining municipal libraries as low-carbon daylight sanctuaries built with engineered cross-laminated timber.",
    categorySlug: "arts-culture",
    tags: ["Architecture", "Design", "Cities", "Culture"],
    publishedAt: new Date("2026-12-14T12:10:00Z"),
    coverImage:
      "https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1600&q=85",
    coverCaption:
      "Multi-level timber reading galleries flooding dense urban civic rooms with indirect northern daylight.",
    coverCredit: "TrendingLines Architecture & Culture",
    gallery: [
      {
        url: "https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1600&q=85",
        label: "Daylight Gallery",
        caption: "Daylit civic reading rooms framed by cross-laminated timber.",
        credit: "Civic Design Archive",
      },
      {
        url: "https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=1400&q=85",
        label: "Acoustic Alcoves",
        caption: "Modular acoustic bays converting smoothly into neighborhood halls.",
        credit: "Urban Library Commons",
      },
    ],
    sections: [
      {
        heading: "Reinventing the Urban Third Place in Mass Timber",
        paragraphs: [
          "As metropolitan housing shrinks and commercial cafes price out students and retirees, municipal governments are investing in adaptable civic libraries designed around warm cross-laminated timber (CLT) grids.",
          "CNC-milled structural timber bays assemble cleanly on tight inner-city lots in half the time of poured reinforced concrete—dramatically cutting noise disruption and cutting embodied carbon by over 45%.",
        ],
        image: {
          url: "https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=1400&q=85",
          caption: "Acoustic timber slats absorb metropolitan street noise inside multi-generational reading rooms.",
          credit: "TrendingLines Culture Desk",
        },
      },
      {
        heading: "Daylight Clerestories & Convertible Evening Forums",
        paragraphs: [
          "Sliding acoustic partitions allow quiet morning study alcoves to reconfigure into 180-seat public lectures, makerspaces, and local documentary screenings after 6 PM.",
        ],
        bullets: [
          "45% lower cradle-to-site embodied carbon compared to steel-concrete frames",
          "Reversible timber-dowel joinery enables future structural expansion",
          "Passive solar chimneys reduce mechanical HVAC loads across mild seasons",
        ],
        quote:
          "Great civic architecture communicates dignity the moment a neighbor steps out of street traffic into quiet light.",
      },
      {
        heading: "Municipal Design Competitions Ahead",
        paragraphs: [
          "Cultural ministries in Pune, Kyoto, and Copenhagen announced open architectural briefs prioritizing adaptive reuse of heritage tram depots into neighborhood timber media commons.",
        ],
      },
    ],
    seedViewsCount: 11,
  },

  // ================= SPORTS (1) =================
  {
    slug: "sports-analytics-biomechanical-workload-telemetry",
    title: "Sports Analytics & Biomechanical Workload Telemetry Reshape Championship Prep",
    subtitle:
      "High-frequency inertial sensors, micro-load recovery markers, and tactical optical tracking replace guesswork in elite endurance and team sports.",
    excerpt:
      "Coaching staffs combining optical match tracking with non-invasive neuromuscular fatigue scores are reducing soft-tissue injuries across grueling international calendars.",
    categorySlug: "sports",
    tags: ["Sports Science", "Analytics", "Athletics", "Cricket"],
    isFeatured: true,
    publishedAt: new Date("2026-12-18T05:30:00Z"),
    coverImage:
      "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1600&q=85",
    coverCaption:
      "Sprint acceleration telemetry and recovery load profiling inside modern high-performance training complexes.",
    coverCredit: "TrendingLines Sports Desk",
    gallery: [
      {
        url: "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1600&q=85",
        label: "Track Telemetry",
        caption: "High-speed stride symmetry and ground-contact profiling during track sessions.",
        credit: "Sports Performance Lab",
      },
      {
        url: "https://images.unsplash.com/photo-1517649763962-0c623066013b?auto=format&fit=crop&w=1400&q=85",
        label: "Endurance Analytics",
        caption: "Lactate-threshold pacing telemetry calibrated over congested tournament weeks.",
        credit: "Athletics Analytics Pool",
      },
    ],
    sections: [
      {
        heading: "Managing Congested Schedules Through Real-Time Biomechanics",
        paragraphs: [
          "With domestic leagues, international tours, and continental championships packing calendars year-round, keeping fast bowlers, midfielders, and sprinters healthy now decides trophies before finals night.",
          "High-performance institutes integrate 1,000Hz force-plate jump tests with millimeter-accuracy inertial vest metrics, spotting subtle left-right hamstring asymmetry days before an athlete feels acute tightness.",
        ],
        image: {
          url: "https://images.unsplash.com/photo-1517649763962-0c623066013b?auto=format&fit=crop&w=1400&q=85",
          caption: "Personalized micro-recovery windows keep peak sprint power intact deep into knockout rounds.",
          credit: "TrendingLines Sports Desk",
        },
      },
      {
        heading: "From Raw GPS Mileage to Eccentric Stress Accounting",
        paragraphs: [
          "Sports scientists moved past simple total kilometers run after noticing that sharp deceleration cuts, bowling delivery impulses, and sprint braking generate exponentially higher tendon stress than steady jogging.",
        ],
        bullets: [
          "Individualized acute-to-chronic workload ratios calibrated per playing position",
          "Force-plate countermovement jump baselines pinpoint neural fatigue in 90 seconds",
          "Sleep architecture & hydration telemetry inform travel-jetlag rotation plans",
        ],
        quote:
          "Modern championship preparation isn't about pushing harder every day—it's about timing peak readiness down to the hour.",
      },
      {
        heading: "Grassroots Academies Adopt Affordable Vision Tracking",
        paragraphs: [
          "Open-source pose-estimation camera kits now bring biomechanical delivery and stride feedback to university and state coaching academies at a fraction of stadium optical array costs.",
        ],
      },
    ],
    seedViewsCount: 16,
  },
];

async function main() {
  const prisma = new PrismaClient();

  const [categories, editors, adminUser] = await Promise.all([
    prisma.category.findMany({
      where: { isActive: true },
      select: { id: true, slug: true, name: true },
    }),
    prisma.user.findMany({
      where: { role: "EDITOR", status: "ACTIVE", deletedAt: null },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        editorCategoryAssignments: { select: { categoryId: true } },
      },
    }),
    prisma.user.findFirst({
      where: { role: "SUPER_ADMIN", status: "ACTIVE", deletedAt: null },
      select: { id: true, name: true },
    }),
  ]);

  const catBySlug = new Map(categories.map((c) => [c.slug, c]));
  const fallbackAuthor = editors[0]?.id ?? adminUser?.id;
  if (!fallbackAuthor) {
    throw new Error("No active EDITOR or SUPER_ADMIN found to own seeded articles.");
  }

  console.log(`Found ${editors.length} active editors and ${categories.length} active categories.`);

  for (const seed of EDITORIAL_ARTICLES) {
    const category = catBySlug.get(seed.categorySlug);
    if (!category) {
      throw new Error(`Category '${seed.categorySlug}' not found in database.`);
    }

    const contentJson = buildComposerCompatibleContentJson(seed);
    const plainTextContent = extractPlainTextFromContentJson(contentJson);
    const readingTimeMinutes = Math.max(
      3,
      estimateReadingTimeMinutes(plainTextContent),
    );

    const existing = await prisma.article.findUnique({
      where: { slug: seed.slug },
      select: { id: true, authorId: true, _count: { select: { revisions: true, views: true } } },
    });

    // Pick initial RBAC-permitted author before final rebalancing
    const eligibleAuthor =
      editors.find((e) =>
        e.editorCategoryAssignments.some((a) => a.categoryId === category.id),
      )?.id ??
      existing?.authorId ??
      fallbackAuthor;

    let articleId: string;
    if (existing) {
      const updated = await prisma.article.update({
        where: { id: existing.id },
        data: {
          title: seed.title,
          subtitle: seed.subtitle,
          excerpt: seed.excerpt,
          contentJson: contentJson as unknown as Prisma.InputJsonValue,
          plainTextContent,
          primaryCategoryId: category.id,
          status: "PUBLISHED",
          isBreaking: Boolean(seed.isBreaking),
          isFeatured: Boolean(seed.isFeatured),
          isPinned: Boolean(seed.isPinned),
          readingTimeMinutes,
          seoTitle: seed.title,
          metaDescription: seed.excerpt,
          focusKeyword: seed.tags[0] ?? null,
          publishedAt: seed.publishedAt,
          deletedAt: null,
        },
        select: { id: true },
      });
      articleId = updated.id;
    } else {
      const created = await prisma.article.create({
        data: {
          title: seed.title,
          slug: seed.slug,
          subtitle: seed.subtitle,
          excerpt: seed.excerpt,
          contentJson: contentJson as unknown as Prisma.InputJsonValue,
          plainTextContent,
          authorId: eligibleAuthor,
          primaryCategoryId: category.id,
          status: "PUBLISHED",
          isBreaking: Boolean(seed.isBreaking),
          isFeatured: Boolean(seed.isFeatured),
          isPinned: Boolean(seed.isPinned),
          readingTimeMinutes,
          seoTitle: seed.title,
          metaDescription: seed.excerpt,
          focusKeyword: seed.tags[0] ?? null,
          publishedAt: seed.publishedAt,
        },
        select: { id: true },
      });
      articleId = created.id;
    }

    // Sync tags idempotently
    await prisma.articleTag.deleteMany({ where: { articleId } });
    for (const tagName of seed.tags) {
      const tagSlug = slugify(tagName);
      const tag = await prisma.tag.upsert({
        where: { slug: tagSlug },
        create: { name: tagName, slug: tagSlug },
        update: {},
      });
      await prisma.articleTag.create({
        data: { articleId, tagId: tag.id },
      });
    }

    // Ensure baseline revision exists
    if (!existing || existing._count.revisions === 0) {
      await prisma.articleRevision.create({
        data: {
          articleId,
          revisionNumber: 1,
          editorId: eligibleAuthor,
          previousContent: {},
          newContent: contentJson as unknown as Prisma.InputJsonValue,
          changeSummary: "Initial editorial publication (enhanced seed)",
        },
      });
    }

    // Seed initial views if article currently has zero views so Trending Now works dynamically
    const viewCount = existing?._count.views ?? 0;
    const targetViews = seed.seedViewsCount ?? 8;
    if (viewCount < targetViews) {
      const missing = targetViews - viewCount;
      await prisma.articleView.createMany({
        data: Array.from({ length: missing }, (_, idx) => ({
          articleId,
          anonymousHash: `seed-view-${seed.slug}-${idx}`,
          activeReadSecs: 140 + idx * 12,
          completed: true,
        })),
      });
    }
  }

  // Strictly distribute ALL articles evenly across active editors within their RBAC categories
  const allDbArticles = await prisma.article.findMany({
    where: { deletedAt: null },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "asc" }],
    select: {
      id: true,
      title: true,
      slug: true,
      primaryCategoryId: true,
      authorId: true,
    },
  });

  const plan = planRbacArticleDistribution(
    editors.map((e) => ({
      id: e.id,
      name: e.name,
      assignedCategoryIds: e.editorCategoryAssignments.map((a) => a.categoryId),
    })),
    allDbArticles,
  );

  for (const assign of plan.assignments) {
    if (assign.fromAuthorId !== assign.toAuthorId) {
      await prisma.article.update({
        where: { id: assign.articleId },
        data: { authorId: assign.toAuthorId },
      });
    }
  }

  // Also ensure active readers or creator subscriptions remain clean and log distribution summary
  const summary = await prisma.article.findMany({
    where: { deletedAt: null },
    orderBy: [{ authorId: "asc" }, { publishedAt: "desc" }],
    select: {
      slug: true,
      status: true,
      author: { select: { name: true, email: true } },
      primaryCategory: { select: { slug: true, name: true } },
      readingTimeMinutes: true,
    },
  });

  console.log("\n=== FINAL RBAC EDITORIAL DISTRIBUTION (" + summary.length + " ARTICLES) ===");
  const countByAuthor = new Map<string, number>();
  for (const row of summary) {
    countByAuthor.set(row.author.name, (countByAuthor.get(row.author.name) ?? 0) + 1);
    console.log(
      `- [${row.primaryCategory.slug}] ${row.slug} -> Editor: ${row.author.name} (${row.readingTimeMinutes} min read)`,
    );
  }
  console.log("\nTotals per editor:", Object.fromEntries(countByAuthor.entries()));
  if (plan.unassigned.length > 0) {
    console.warn("Unassigned due to zero eligible editors:", plan.unassigned);
  }

  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
