import axios from 'axios'

export const api = axios.create({baseURL:'/api',headers:{Accept:'application/json','X-Requested-With':'XMLHttpRequest'}})
api.interceptors.response.use(response=>response,error=>{
  if([401,419].includes(error.response?.status))window.location.assign('/login')
  return Promise.reject(error)
})
