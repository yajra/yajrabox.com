import Alpine from 'alpinejs';
import focus from '@alpinejs/focus';
import searchComponent from './docs/components/search';

Alpine.plugin(focus);
Alpine.data('searchComponent', searchComponent);
Alpine.start();
