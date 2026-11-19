import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { detectMedia, youtubeId } from '../core/media-detect';

/** YouTube's player accepts commands from the page that embeds it; only send them to YouTube. */
const YOUTUBE_ORIGIN = 'https://www.youtube.com';

/**
 * One lightbox slide: an image, an MP4/WebM/Ogg video or a YouTube player.
 * Replaces `custom-img` from the original packages (class names kept).
 *
 * Differences from the original:
 * - Only the YouTube embed URL is marked as trusted, and it is built from a validated
 *   11-character ID. Images and videos use normal (sanitised) bindings.
 * - Pausing only touches this slide's own player, never other videos on the page.
 */
@Component({
  selector: 'nms-media',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'custom-image-main', '[class.ng-fullimage-loading]': 'loading()' },
  template: `
    @switch (media().kind) {
      @case ('youtube') {
        @if (youtubeSrc(); as src) {
          <iframe
            #youtube
            class="youtube"
            [src]="src"
            [attr.title]="title() || alt() || 'YouTube video'"
            [attr.loading]="lazy() ? 'lazy' : null"
            allow="autoplay; encrypted-media; picture-in-picture"
            allowfullscreen
            (load)="loaded()"
          ></iframe>
        }
      }
      @case ('video') {
        <video
          #video
          class="video"
          [src]="media().src"
          [controls]="controls()"
          [attr.aria-label]="alt() || title() || null"
          controlsList="nodownload"
          playsinline
          preload="metadata"
          (click)="onVideoClick()"
          (loadeddata)="loaded()"
          (error)="loaded()"
        ></video>
      }
      @default {
        @if (media().src) {
          <img
            class="image"
            [src]="media().src"
            [alt]="alt()"
            [attr.title]="title() || null"
            [attr.loading]="lazy() ? 'lazy' : null"
            (load)="loaded()"
            (error)="onImageError($event)"
          />
        } @else {
          <div class="invalid-msg" [attr.dir]="direction()">Invalid file format</div>
        }
      }
    }
  `,
})
export class SliderMediaComponent {
  private readonly sanitizer = inject(DomSanitizer);

  /** Image, video or YouTube URL (or a `data:` URI). */
  readonly src = input.required<string>();
  /** This slide is the one being shown. */
  readonly active = input(false);
  /** Start playback when the slide becomes active. */
  readonly autoplay = input(false);
  /** Show player controls. */
  readonly controls = input(true);
  readonly alt = input('');
  readonly title = input('');
  readonly direction = input<string>('ltr');
  readonly lazy = input(false);
  /** Image to use if `src` fails to load. */
  readonly fallback = input<string | null>(null);

  /** Emits when the media has loaded (or failed for good). */
  readonly ready = output<void>();

  protected readonly loading = signal(true);
  protected readonly media = computed(() =>
    detectMedia(this.src(), { context: 'lightbox', autoplay: this.autoplay() && this.active(), controls: this.controls() }),
  );

  /** Only YouTube embed URLs are trusted, and they are rebuilt from a validated ID by detectMedia. */
  protected readonly youtubeSrc = computed<SafeResourceUrl | null>(() => {
    const media = this.media();
    return media.kind === 'youtube' && youtubeId(media.src)
      ? this.sanitizer.bypassSecurityTrustResourceUrl(media.src)
      : null;
  });

  private readonly videoEl = viewChild<ElementRef<HTMLVideoElement>>('video');
  private readonly youtubeEl = viewChild<ElementRef<HTMLIFrameElement>>('youtube');
  private triedFallback = false;

  constructor() {
    // Reset the loading state when the source changes.
    effect(() => {
      this.src();
      untracked(() => {
        this.loading.set(true);
        this.triedFallback = false;
      });
    });

    // Pause when the slide is no longer shown; autoplay MP4 when it becomes active.
    effect(() => {
      const active = this.active();
      const video = this.videoEl()?.nativeElement;
      const autoplay = this.autoplay();
      if (video) {
        if (!active) {
          video.pause?.();
        } else if (autoplay) {
          video.play?.()?.catch?.(() => undefined); // browsers may block autoplay with sound
        }
      }
      if (!active) {
        this.pauseYoutube();
      }
    });
  }

  protected loaded(): void {
    this.loading.set(false);
    this.ready.emit();
  }

  /** Swaps in the fallback image once; if that fails too, stop showing the spinner. */
  protected onImageError(event: Event): void {
    const fallback = this.fallback();
    if (fallback && !this.triedFallback) {
      this.triedFallback = true;
      (event.target as HTMLImageElement).src = fallback;
      return;
    }
    this.loaded();
  }

  /** Without controls, clicking the video toggles playback (as in the originals). */
  protected onVideoClick(): void {
    const video = this.videoEl()?.nativeElement;
    if (!video || this.controls()) {
      return;
    }
    if (video.paused) {
      video.play?.()?.catch?.(() => undefined);
    } else {
      video.pause?.();
    }
  }

  private pauseYoutube(): void {
    const frame = this.youtubeEl()?.nativeElement;
    frame?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: 'pauseVideo', args: '' }), YOUTUBE_ORIGIN);
  }
}
