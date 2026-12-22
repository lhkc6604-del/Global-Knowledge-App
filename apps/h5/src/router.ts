import { createRouter, createWebHashHistory } from 'vue-router'
import HomeView from './views/HomeView.vue'
import DiscoverView from './views/DiscoverView.vue'
import LibraryView from './views/LibraryView.vue'
import MineView from './views/MineView.vue'
import SectionView from './views/SectionView.vue'
import ArticleView from './views/ArticleView.vue'
import SearchView from './views/SearchView.vue'

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/discover', name: 'discover', component: DiscoverView },
    { path: '/library', name: 'library', component: LibraryView },
    { path: '/mine', name: 'mine', component: MineView },
    { path: '/section/:key', name: 'section', component: SectionView },
    { path: '/article/:id', name: 'article', component: ArticleView },
    { path: '/search', name: 'search', component: SearchView },
  ],
})
