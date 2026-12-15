export const expertMode=typeof location!=='undefined'&&location.pathname.startsWith('/expert/')
export const apiRoot=expertMode?'/expert/api/ai/':'/api/ai/'
