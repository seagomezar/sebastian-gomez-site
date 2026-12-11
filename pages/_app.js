import { useEffect, useRef } from 'react';
import 'prismjs/themes/prism-tomorrow.css';
import { Montserrat } from 'next/font/google';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Script from 'next/script';
import '../styles/globals.scss';
import { DefaultSeo } from 'next-seo';
import Layout from '../components/Layout';
import SEO from '../next-seo.config';
import * as ga from '../lib/analytics';

const montserrat = Montserrat({
  weight: ['300', '400', '500', '600', '700'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-montserrat',
});

// Sanitize DefaultSeo without modifying next-seo.config.js:
// - Remove hardcoded openGraph.url ('/') so inner pages do not inherit root og:url.
// - Fix Twitter handle/site to @sebasgojs.
const defaultOpenGraph = { ...(SEO.openGraph || {}) };
delete defaultOpenGraph.url;

const defaultSeoConfig = {
  ...SEO,
  openGraph: defaultOpenGraph,
  twitter: {
    ...(SEO.twitter || {}),
    handle: '@sebasgojs',
    site: '@sebasgojs',
  },
};

function MyApp({ Component, pageProps }) {
  const router = useRouter();
  const gaInitializedRef = useRef(false);

  // Queue gtag('js') and gtag('config', ..., { send_page_view: true }) once on mount.
  // Because lib/analytics.js pushes into window.dataLayer directly, this never drops
  // even if gtag/js has not finished downloading yet.
  useEffect(() => {
    if (!gaInitializedRef.current) {
      ga.initGA();
      gaInitializedRef.current = true;
    }
  }, []);

  // Track SPA route changes only once per navigation (no router.asPath dependency).
  useEffect(() => {
    const handleRouteChange = (url) => {
      ga.pageview(url);
    };

    router.events.on('routeChangeComplete', handleRouteChange);

    return () => {
      router.events.off('routeChangeComplete', handleRouteChange);
    };
  }, [router.events]);

  return (
    <div className={`${montserrat.variable} font-sans`}>
      <Layout>
        <DefaultSeo {...defaultSeoConfig} />
        <Head>
          <meta charSet="UTF-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        </Head>
        {ga.isAnalyticsEnabled && (
          <Script
            id="google-analytics-gtag"
            strategy="afterInteractive"
            src={`https://www.googletagmanager.com/gtag/js?id=${ga.GA_MEASUREMENT_ID}`}
          />
        )}
        <Component {...pageProps} />
      </Layout>
    </div>
  );
}

export default MyApp;
