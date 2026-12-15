import {expertMode} from './apiRoot.ts'
export const storageKey=(key:string)=>expertMode?'demo.'+key:key
export const appStorage={
 getItem:(key:string)=>localStorage.getItem(storageKey(key)),
 setItem:(key:string,data:string)=>localStorage.setItem(storageKey(key),data),
 removeItem:(key:string)=>localStorage.removeItem(storageKey(key))
}
