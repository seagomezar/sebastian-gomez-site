
import Document, {
  Html,
  Head,
  Main,
  NextScript,
} from 'next/document';
import { CONSENT_MODE_INIT_SCRIPT } from '../lib/analytics';

class MyDocument extends Document {
  static async getInitialProps(ctx) {
    const initialProps = await Document.getInitialProps(ctx);
    return { ...initialProps };
  }

  render() {
    return (
      <Html>
        <Head>
          <link rel="icon" href="/favicon.ico" />
          <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
          <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
          <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
          <link rel="manifest" href="/site.webmanifest" />
          <link
            rel="alternate"
            type="application/rss+xml"
            title="Sebastian Gomez — RSS Feed"
            href="https://www.sebastian-gomez.com/rss.xml"
          />

          {/* Initialize dataLayer, gtag, and Google Consent Mode v2 synchronously
              BEFORE gtag/js or AdSense loads. */}
          <script
            id="google-consent-mode-init"
            dangerouslySetInnerHTML={{ __html: CONSENT_MODE_INIT_SCRIPT }}
          />

          {/* Google AdSense is loaded on demand via native DOM script injection in
              AdWidget so pages without ads (e.g. /conferences/[slug]) never pay for it
              and AdSense never receives a data-nscript attribute. */}
        </Head>
        <body>
          <Main />
          <NextScript />
        </body>
      </Html>
    );
  }
}

export default MyDocument;
