export const SELECTORS = {
  // Profile page - note list
  feedsContainer: '#userPostedFeeds',
  noteItem: '#userPostedFeeds section.note-item',
  exploreLink: 'a[href*="/explore/"]',
  coverLink: 'a.cover',
  titleSpan: 'a.title span',
  playIcon: '.play-icon',
  topTag: '.top-tag-area',
  likeCount: '.like-wrapper .count',
  feedsLoading: '.feeds-loading',
  userPage: '.user-page',
  activeTab: '.reds-tab-item.active',

  // Detail page - common
  detailTitle: '#detail-title',
  detailDesc: '#detail-desc',
  detailNoteText: '#detail-desc .note-text',

  // Detail page - video
  detailVideo: 'video',

  // Detail page - image (swiper)
  detailSwiperSlide: '.swiper-slide img[src]',
  detailSwiperWrapper: '.swiper-wrapper',
} as const;

export function extractNoteIdFromHref(href: string): string | null {
  const exploreMatch = href.match(/\/explore\/([a-f0-9]+)/i);
  if (exploreMatch) return exploreMatch[1];
  const profileMatch = href.match(/\/user\/profile\/[^/]+\/([a-f0-9]+)/i);
  if (profileMatch) return profileMatch[1];
  return null;
}
