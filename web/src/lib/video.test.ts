import { describe, expect, it } from 'vitest'
import { isOnDrive, playerOf, siteOf, videoLink } from './video'

describe('videoLink', () => {
  it('accepts web pages only', () => {
    expect(videoLink(' youtube.com/watch?v=1 ')).toBe('https://youtube.com/watch?v=1')
    expect(videoLink('http://example.com/a')).toBe('http://example.com/a')
    expect(videoLink(' ')).toBe('')
    expect(videoLink('javascript:alert(1)')).toBeNull()
    expect(videoLink('reteta mamei')).toBeNull()
    expect(videoLink('clip')).toBeNull()
  })

  it('names the site', () => {
    expect(siteOf('https://www.youtube.com/watch?v=1')).toBe('youtube.com')
    expect(isOnDrive('https://drive.google.com/file/d/abc/view')).toBe(true)
  })
})

describe('playerOf', () => {
  const youtube = 'https://www.youtube-nocookie.com/embed/aB3_x-9?playsinline=1&rel=0'

  it.each([
    ['https://www.youtube.com/watch?v=aB3_x-9&list=x', youtube, false],
    ['https://m.youtube.com/watch?v=aB3_x-9&t=1m30s', `${youtube}&start=90`, false],
    ['https://youtu.be/aB3_x-9?si=zz&t=42', `${youtube}&start=42`, false],
    ['https://youtube.com/shorts/aB3_x-9?feature=share', youtube, true],
    ['https://drive.google.com/file/d/1a_B-c/view?usp=sharing', 'https://drive.google.com/file/d/1a_B-c/preview', false],
    ['https://drive.google.com/file/u/0/d/1a_B-c/view?resourcekey=0-k', 'https://drive.google.com/file/d/1a_B-c/preview?resourcekey=0-k', false],
    ['https://drive.google.com/open?id=1a_B-c', 'https://drive.google.com/file/d/1a_B-c/preview', false],
    ['https://www.tiktok.com/@chef/video/7123?lang=ro', 'https://www.tiktok.com/player/v1/7123', true],
    ['https://www.instagram.com/reel/C_a-1/?igsh=x', 'https://www.instagram.com/p/C_a-1/embed/', true],
  ])('%s', (link, src, tall) => {
    expect(playerOf(link)).toEqual({ src, tall })
  })

  it.each([
    'https://example.com/clip',
    'https://youtube.com/@chef',
    'https://youtube.com.example.com/watch?v=1',
    'https://youtube.com/watch?v=a"b',
    'https://drive.google.com/drive/folders/1a_B-c',
    'https://vm.tiktok.com/ZM1/',
  ])('only links to %s', (link) => {
    expect(playerOf(link)).toBeNull()
  })
})
