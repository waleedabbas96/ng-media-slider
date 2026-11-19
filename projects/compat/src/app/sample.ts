// The original README's "Add custom navigation button" sample, verbatim except:
// - the import path ('ng-image-slider' -> 'ng-media-slider'),
// - `standalone: false`, which `ng update` adds to NgModule components in Angular 19+,
// - the "imageObject = [{...}]" placeholder filled in.
import { Component, ViewChild } from '@angular/core';
import { NgImageSliderComponent } from 'ng-media-slider';

@Component({
    selector: 'sample',
    standalone: false,
        template:`
        <ng-image-slider [images]="imageObject" #nav>
        </ng-image-slider>
        <button (click)="prevImageClick()">Prev</button>
        <button (click)="nextImageClick()">Next</button>
        `
})
export class Sample {
    @ViewChild('nav') slider: NgImageSliderComponent;
    imageObject = [{
        image: 'assets/img/slider/1.jpg',
        thumbImage: 'assets/img/slider/1_min.jpeg',
        alt: 'alt of image',
        title: 'title of image'
    }, {
        image: 'assets/img/slider/2.jpg',
        thumbImage: 'assets/img/slider/2_min.jpeg',
        title: 'second'
    }, {
        image: 'assets/img/slider/3.jpg',
        thumbImage: 'assets/img/slider/3_min.jpeg',
        title: 'third'
    }, {
        image: 'assets/img/slider/4.jpg',
        thumbImage: 'assets/img/slider/4_min.jpeg',
        title: 'fourth'
    }, {
        image: 'assets/img/slider/5.jpg',
        thumbImage: 'assets/img/slider/5_min.jpeg',
        title: 'fifth'
    }, {
        image: 'assets/img/slider/6.jpg',
        thumbImage: 'assets/img/slider/6_min.jpeg',
        title: 'sixth'
    }];

    prevImageClick() {
        this.slider.prev();
    }

    nextImageClick() {
        this.slider.next();
    }
}
