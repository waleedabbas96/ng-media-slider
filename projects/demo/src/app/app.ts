import { Component, signal } from '@angular/core';
import { ArrowClickEvent, NgImageSliderComponent, SliderItem } from 'ng-media-slider';

const photo = (id: number, title?: string, alt?: string): SliderItem => ({
  image: `https://picsum.photos/id/${id}/1200/800`,
  thumbImage: `https://picsum.photos/id/${id}/410/400`,
  title,
  alt,
});

@Component({
  imports: [NgImageSliderComponent],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly images = signal<SliderItem[]>([
    photo(1015, 'River valley'),
    photo(1018, undefined, 'Mountain range'),
    photo(1025, 'Pug in a blanket'),
    { video: 'https://youtu.be/6pxRHBw-k8M', title: 'YouTube video' },
    photo(1039, 'Waterfall'),
    photo(1043, 'Forest'),
    photo(1050, 'Coast'),
    photo(1062, 'Dog'),
  ]);

  protected readonly lastClicked = signal<number | null>(null);
  protected readonly lastArrow = signal<ArrowClickEvent | null>(null);

  protected addImage(): void {
    const n = this.images().length;
    this.images.update((list) => [...list, photo(1000 + n * 7, `Added #${n + 1}`)]);
  }
}
