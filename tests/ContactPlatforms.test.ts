/** Which site a match's contact link points to, so Match can show its logo and name. */
import { describe, expect, test } from "bun:test";
import { contactPlatform } from "../src/web/contact-platforms.ts";
import { getLanguage, setLanguage } from "../src/web/i18n.ts";

const site = (url: string) => contactPlatform(url)?.name;

describe("recognizing a contact link's site", () => {
  test("a profile address names its site", () => {
    expect(site("https://www.instagram.com/lumi.draws/")).toBe("Instagram");
    expect(site("https://x.com/lumi_draws")).toBe("X");
    expect(site("https://bsky.app/profile/lumi.bsky.social")).toBe("Bluesky");
    expect(site("https://archiveofourown.org/users/lumi")).toBe("Archive of Our Own");
    expect(site("https://www.xiaohongshu.com/user/profile/5f1e")).toBe("Xiaohongshu");
  });

  test("older and short addresses lead to the same site", () => {
    expect(site("https://twitter.com/lumi_draws")).toBe("X");
    expect(site("https://youtu.be/abc")).toBe("YouTube");
    expect(site("https://b23.tv/xyz")).toBe("Bilibili");
    expect(site("https://m.weibo.cn/u/123")).toBe("Weibo");
    expect(site("https://discord.gg/abc")).toBe("Discord");
  });

  test("a subdomain of a site counts, and letter case and a trailing dot don't matter", () => {
    expect(site("https://lumi.tumblr.com/")).toBe("Tumblr");
    expect(site("https://lumi.carrd.co")).toBe("Carrd");
    expect(site("https://WWW.Pixiv.NET/users/1")).toBe("pixiv");
    expect(site("https://instagram.com./lumi")).toBe("Instagram");
  });

  test("a look-alike address is not mistaken for a site", () => {
    expect(site("https://box.com/lumi")).toBeUndefined();
    expect(site("https://notinstagram.com/lumi")).toBeUndefined();
    expect(site("https://instagram.com.example.net/lumi")).toBeUndefined();
    expect(site("https://example.com/instagram.com")).toBeUndefined();
  });

  test("an unknown site or a broken address has no platform", () => {
    expect(site("https://lumi-art.example/")).toBeUndefined();
    expect(site("not a url")).toBeUndefined();
  });

  test("every known site has a logo", () => {
    for (const url of ["https://instagram.com", "https://x.com", "https://tumblr.com", "https://bsky.app", "https://discord.com", "https://xiaohongshu.com", "https://weibo.com", "https://bilibili.com", "https://pixiv.net", "https://archiveofourown.org", "https://youtube.com", "https://tiktok.com", "https://threads.net", "https://reddit.com", "https://twitch.tv", "https://carrd.co", "https://ko-fi.com", "https://deviantart.com", "https://anilist.co", "https://myanimelist.net", "https://facebook.com", "https://linktr.ee", "https://patreon.com"]) {
      expect(contactPlatform(url)?.logo).toMatch(/^[Mm][MmLlHhVvCcSsQqTtAaZz0-9.,\- eE]+$/u);
    }
  });

  test("Chinese sites use their Chinese names in the Chinese interface", () => {
    const previous = getLanguage();
    try {
      setLanguage("zh-Hans");
      expect(site("https://xiaohongshu.com/user/profile/1")).toBe("小红书");
      expect(site("https://weibo.com/u/1")).toBe("微博");
      expect(site("https://bilibili.com/space/1")).toBe("哔哩哔哩");
      expect(site("https://instagram.com/lumi")).toBe("Instagram");
    } finally {
      setLanguage(previous);
    }
  });
});
