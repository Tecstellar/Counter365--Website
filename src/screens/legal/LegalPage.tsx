import React, { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, FileText, Mail, Phone, ExternalLink } from 'lucide-react';

interface LegalSection {
  heading: string;
  paragraphs?: string[];
  bullets?: Array<{ label?: string; text: string }>;
  includeContactLinks?: boolean;
}

interface LegalPageLayoutProps {
  docType: 'privacy' | 'terms';
  title: string;
  subtitle: string;
  effectiveDate: string;
  sections: LegalSection[];
}

const PRIVACY_SECTIONS: LegalSection[] = [
  {
    heading: '1. Overview & Commitment',
    paragraphs: [
      'Counter 365, developed and operated by Tecstellar ("we", "us", "our"), provides fast point-of-sale, billing, and counter management solutions for restaurants, cafés, bakeries, juice stalls, and quick-service retail businesses. We treat your shop data, financial records, and customer relationships with strict confidentiality and modern security controls.',
    ],
  },
  {
    heading: '2. Data We Collect',
    bullets: [
      {
        label: 'Shop Information:',
        text: 'Business name, branch details, tax / GSTIN registration, contact number, and counter configuration.',
      },
      {
        label: 'Catalog & Inventory:',
        text: 'Menu items, categories, pricing, tax rates, and modifier setups.',
      },
      {
        label: 'Transaction & Due Records:',
        text: 'Order history, timestamped receipts, payment modes, and customer due balances entered by your staff.',
      },
      {
        label: 'Customer Contact Info:',
        text: 'Phone numbers and names voluntarily entered at checkout to deliver digital WhatsApp / SMS receipts and track credit balances.',
      },
    ],
  },
  {
    heading: '3. How Your Data Is Used',
    bullets: [
      {
        text: 'To compute bills accurately, format thermal receipts, and sync transactions in real time between your mobile devices and web terminals.',
      },
      {
        text: 'To maintain persistent sales analytics, shift totals, and customer balance books.',
      },
      {
        text: "We never sell, rent, or trade your data or your customers' contact numbers to third-party advertisers.",
      },
    ],
  },
  {
    heading: '4. Cloud Security & Storage',
    paragraphs: [
      'All communication between your counter terminals and Counter 365 cloud servers is secured via TLS 1.3 encryption. Offline data is stored in tamper-safe local storage and synchronizes automatically upon reconnecting to the internet.',
    ],
  },
  {
    heading: '5. Data Control & Deletion',
    paragraphs: [
      'You retain total ownership of your commercial data. You may export sales summaries or request permanent deletion of your account and related database records at any time by contacting our support desk.',
    ],
  },
  {
    heading: '6. Contact Our Privacy Team',
    paragraphs: [
      'If you have questions regarding privacy or data handling, reach out to our team using the direct support details below.',
    ],
    includeContactLinks: true,
  },
];

const TERMS_SECTIONS: LegalSection[] = [
  {
    heading: '1. Agreement to Terms',
    paragraphs: [
      'By registering, accessing, or subscribing to Counter 365 (via web or mobile applications), you agree to be bound by these Terms and Conditions provided by Tecstellar. If you do not agree to these terms, please do not use the software.',
    ],
  },
  {
    heading: '2. License & Service Scope',
    paragraphs: [
      'Tecstellar grants you a non-exclusive, non-transferable subscription license to use Counter 365 for your commercial billing and counter operations. Features, device limits, and reporting depth correspond to your active subscription plan (3 Months, 6 Months, or 12 Months).',
    ],
  },
  {
    heading: '3. Merchant Responsibilities',
    bullets: [
      {
        text: 'You are solely responsible for ensuring the accuracy of catalog items, prices, discounts, and GST percentages configured in your system.',
      },
      {
        text: 'You agree to maintain the confidentiality of your login PINs and one-time passwords (OTP).',
      },
      {
        text: 'You warrant that all transactions billed through Counter 365 comply with applicable local commerce and taxation laws.',
      },
    ],
  },
  {
    heading: '4. Subscription, Pricing & Taxes',
    paragraphs: [
      'Subscription fees are prepaid according to the chosen billing cycle. All listed plan prices are subject to statutory Indian Goods and Services Tax (18% GST). Upon payment, you receive a valid GST tax invoice for input tax credit (ITC) claims.',
    ],
  },
  {
    heading: '5. Service Availability & Offline Capability',
    paragraphs: [
      'Counter 365 is designed with offline-first billing so your counters never halt during internet drops. While Tecstellar targets 99.9% cloud synchronization uptime, we are not liable for business interruptions caused by hardware failure, network outages, or device-level issues.',
    ],
  },
  {
    heading: '6. Governing Law & Support',
    paragraphs: [
      'These terms are governed by the laws of India. For support, customization, or billing inquiries, contact Tecstellar using the details below.',
    ],
    includeContactLinks: true,
  },
];

const LegalPageLayout: React.FC<LegalPageLayoutProps> = ({
  docType,
  title,
  subtitle,
  effectiveDate,
  sections,
}) => {
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    document.title = `${title} — Counter 365`;
  }, [title]);

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#FBF6EE',
        color: '#1B120B',
        fontFamily: '"DM Sans", system-ui, -apple-system, sans-serif',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Top Navbar */}
      <header
        style={{
          position: 'sticky',
          top: 14,
          zIndex: 40,
          width: 'calc(100% - 32px)',
          maxWidth: 1040,
          margin: '14px auto 0',
          height: 60,
          borderRadius: 99,
          padding: '0 14px 0 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'rgba(251, 246, 238, 0.94)',
          border: '1px solid rgba(27, 18, 11, 0.09)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          boxShadow: '0 2px 12px rgba(27, 18, 11, 0.04)',
        }}
      >
        <Link
          to="/"
          style={{ display: 'flex', alignItems: 'center', textDecoration: 'none' }}
          title="Back to Counter 365 Home"
        >
          <img
            src="/counter365_brand_light.png"
            alt="Counter 365"
            style={{ height: 30, width: 'auto', objectFit: 'contain', display: 'block' }}
          />
        </Link>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 14px',
              borderRadius: 99,
              fontSize: 13.5,
              fontWeight: 600,
              color: '#1B120B',
              background: 'rgba(27, 18, 11, 0.05)',
              textDecoration: 'none',
            }}
          >
            <ArrowLeft size={15} />
            <span>Home</span>
          </Link>
          <button
            type="button"
            onClick={() => navigate('/login')}
            style={{
              padding: '9px 18px',
              borderRadius: 99,
              border: 'none',
              background: '#FF5A00',
              color: '#FFFFFF',
              fontSize: 13.5,
              fontWeight: 600,
              cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(255, 90, 0, 0.25)',
            }}
          >
            Get started
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main
        style={{
          flex: 1,
          width: '100%',
          maxWidth: 880,
          margin: '36px auto 56px',
          padding: '0 20px',
        }}
      >
        {/* Legal Switcher Tabs */}
        <div
          style={{
            display: 'inline-flex',
            gap: 8,
            padding: 5,
            borderRadius: 99,
            background: '#F4EBDD',
            border: '1px solid rgba(27, 18, 11, 0.08)',
            marginBottom: 24,
            flexWrap: 'wrap',
          }}
        >
          <Link
            to="/privacy-policy"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              padding: '8px 16px',
              borderRadius: 99,
              fontSize: 13.5,
              fontWeight: 700,
              textDecoration: 'none',
              background: docType === 'privacy' ? '#1B120B' : 'transparent',
              color: docType === 'privacy' ? '#FFFFFF' : '#5E5146',
            }}
          >
            <ShieldCheck size={15} />
            <span>Privacy Policy</span>
          </Link>
          <Link
            to="/terms-of-condition"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              padding: '8px 16px',
              borderRadius: 99,
              fontSize: 13.5,
              fontWeight: 700,
              textDecoration: 'none',
              background: docType === 'terms' ? '#1B120B' : 'transparent',
              color: docType === 'terms' ? '#FFFFFF' : '#5E5146',
            }}
          >
            <FileText size={15} />
            <span>Terms & Conditions</span>
          </Link>
        </div>

        {/* Legal Card */}
        <article
          style={{
            background: '#FFFFFF',
            borderRadius: 24,
            border: '1px solid rgba(27, 18, 11, 0.09)',
            boxShadow: '0 14px 40px rgba(27, 18, 11, 0.06)',
            padding: 'clamp(24px, 4vw, 44px)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              paddingBottom: 22,
              marginBottom: 28,
              borderBottom: '1px solid #F2ECE3',
              flexWrap: 'wrap',
            }}
          >
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: '50%',
                background: '#FFF3EA',
                border: '1.5px solid #FED7AA',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <img
                src="/counter365_icon.png"
                alt="Counter 365"
                style={{ width: 32, height: 32, objectFit: 'contain' }}
              />
            </div>
            <div>
              <span
                style={{
                  display: 'inline-block',
                  fontSize: 11.5,
                  fontWeight: 700,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color: '#FF5A00',
                  marginBottom: 4,
                }}
              >
                {effectiveDate}
              </span>
              <h1
                style={{
                  fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
                  fontSize: 'clamp(1.75rem, 3.6vw, 2.35rem)',
                  fontWeight: 800,
                  letterSpacing: '-0.03em',
                  lineHeight: 1.1,
                  margin: 0,
                  color: '#1B120B',
                }}
              >
                {title}
              </h1>
              <p style={{ margin: '6px 0 0', fontSize: 14, color: '#7A6B5D' }}>
                {subtitle}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
            {sections.map((section) => (
              <section key={section.heading}>
                <h2
                  style={{
                    fontFamily: '"Bricolage Grotesque", system-ui, sans-serif',
                    fontSize: 18.5,
                    fontWeight: 700,
                    color: '#1B120B',
                    margin: '0 0 10px',
                    letterSpacing: '-0.015em',
                  }}
                >
                  {section.heading}
                </h2>

                {section.paragraphs?.map((text, idx) => (
                  <p
                    key={idx}
                    style={{
                      margin: '0 0 10px',
                      fontSize: 15,
                      lineHeight: 1.7,
                      color: '#3F342B',
                    }}
                  >
                    {text}
                  </p>
                ))}

                {section.bullets && (
                  <ul
                    style={{
                      margin: '6px 0 0',
                      paddingLeft: 20,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    {section.bullets.map((bullet, idx) => (
                      <li
                        key={idx}
                        style={{
                          fontSize: 15,
                          lineHeight: 1.65,
                          color: '#3F342B',
                        }}
                      >
                        {bullet.label ? (
                          <>
                            <strong style={{ color: '#1B120B' }}>{bullet.label}</strong>{' '}
                            {bullet.text}
                          </>
                        ) : (
                          bullet.text
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                {section.includeContactLinks && (
                  <div
                    style={{
                      marginTop: 14,
                      padding: 16,
                      borderRadius: 14,
                      background: '#FBF6EE',
                      border: '1px solid rgba(27, 18, 11, 0.08)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 16,
                    }}
                  >
                    <a
                      href="mailto:support@tecstellar.com"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        color: '#FF5A00',
                        fontWeight: 700,
                        fontSize: 14,
                        textDecoration: 'none',
                      }}
                    >
                      <Mail size={16} />
                      <span>support@tecstellar.com</span>
                    </a>
                    <a
                      href="tel:+918870500106"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        color: '#1B120B',
                        fontWeight: 700,
                        fontSize: 14,
                        textDecoration: 'none',
                      }}
                    >
                      <Phone size={16} />
                      <span>+91 88705 00106</span>
                    </a>
                  </div>
                )}
              </section>
            ))}
          </div>
        </article>
      </main>

      {/* Footer */}
      <footer
        style={{
          background: '#1E140D',
          color: '#E7DDD1',
          padding: '26px 22px',
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
        }}
      >
        <div
          style={{
            maxWidth: 1040,
            margin: '0 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 16,
            fontSize: 13.5,
          }}
        >
          <span style={{ color: '#A3988B' }}>
            © 2026 Counter 365 · Powered by{' '}
            <a
              href="https://tecstellar.com"
              target="_blank"
              rel="noreferrer"
              style={{ color: '#FFFFFF', fontWeight: 600, textDecoration: 'none' }}
            >
              Tecstellar
            </a>
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
            <Link
              to="/privacy-policy"
              style={{
                color: docType === 'privacy' ? '#FF9A4D' : '#D5C9BB',
                fontWeight: docType === 'privacy' ? 700 : 500,
                textDecoration: 'none',
              }}
            >
              Privacy Policy
            </Link>
            <Link
              to="/terms-of-condition"
              style={{
                color: docType === 'terms' ? '#FF9A4D' : '#D5C9BB',
                fontWeight: docType === 'terms' ? 700 : 500,
                textDecoration: 'none',
              }}
            >
              Terms & Conditions
            </Link>
            <a
              href="https://counter365-admin.tecstellar.com/"
              target="_blank"
              rel="noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                color: '#A3988B',
                textDecoration: 'none',
              }}
            >
              <span>Admin Login</span>
              <ExternalLink size={12} />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};

export const PrivacyPolicyScreen: React.FC = () => (
  <LegalPageLayout
    docType="privacy"
    title="Privacy Policy"
    subtitle="Counter 365 · Powered by Tecstellar"
    effectiveDate="Effective 2026 · Data Protection"
    sections={PRIVACY_SECTIONS}
  />
);

export const TermsOfConditionScreen: React.FC = () => (
  <LegalPageLayout
    docType="terms"
    title="Terms & Conditions"
    subtitle="Counter 365 · Powered by Tecstellar"
    effectiveDate="Effective 2026 · Service Terms"
    sections={TERMS_SECTIONS}
  />
);
