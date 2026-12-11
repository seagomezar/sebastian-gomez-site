import {
  FacebookShareButton,
  FacebookIcon,
  PinterestShareButton,
  PinterestIcon,
  RedditShareButton,
  RedditIcon,
  WhatsappShareButton,
  WhatsappIcon,
  LinkedinShareButton,
  LinkedinIcon,
  TwitterShareButton,
  TwitterIcon,
} from 'next-share';

const SITE_URL = 'https://www.sebastian-gomez.com';

export default function SocialShare({ url, locale = 'es', media = '', title }) {
  const shareUrl =
    locale === 'en'
      ? `${SITE_URL}/en/post/${url}`
      : `${SITE_URL}/post/${url}`;

  return (
    <div className="flex flex-wrap items-center gap-2 my-4">
      <TwitterShareButton url={shareUrl} title={title}>
        <TwitterIcon size={32} round />
      </TwitterShareButton>
      <FacebookShareButton url={shareUrl}>
        <FacebookIcon size={32} round />
      </FacebookShareButton>
      <PinterestShareButton url={shareUrl} media={media}>
        <PinterestIcon size={32} round />
      </PinterestShareButton>
      <RedditShareButton url={shareUrl} title={title}>
        <RedditIcon size={32} round />
      </RedditShareButton>
      <WhatsappShareButton url={shareUrl} title={title}>
        <WhatsappIcon size={32} round />
      </WhatsappShareButton>
      <LinkedinShareButton url={shareUrl}>
        <LinkedinIcon size={32} round />
      </LinkedinShareButton>
    </div>
  );
}
