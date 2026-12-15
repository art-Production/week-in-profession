export const expertMode=location.pathname.startsWith('/expert/')
export const apiRoot=expertMode?'/expert/api/ai/':'/api/ai/'
