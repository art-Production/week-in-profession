import {useLayoutEffect,useEffect,useRef,type ButtonHTMLAttributes,type ReactNode} from 'react'

type Props=ButtonHTMLAttributes<HTMLButtonElement>&{tone?:'primary'|'white'|'lime'|'quiet'}
export function Button({tone='primary',className='',...rest}:Props){
  return <button type="button" className={['btn',tone,className].join(' ')} {...rest}/>
}
export function IconButton({label,...props}:Props&{label:string}){
  return <Button tone="white" className="icon-btn" aria-label={label} title={label} {...props}/>
}
export function Modal({title,close,children,variant="standard"}:{variant?:"standard"|"cover"|"pass"|"tablet";title:string,close:()=>void,children:ReactNode}){
  const ref=useRef<HTMLDialogElement>(null)
  useLayoutEffect(()=>{
    const trigger=document.activeElement
    const dialog=ref.current!
    dialog.showModal()
    return ()=>{
      dialog.close()
      if(trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({preventScroll:true})
    }
  },[])
  useEffect(()=>{ref.current!.querySelector<HTMLElement>('#modal-heading')?.focus()},[title])
  return <dialog ref={ref} className={"modal-"+variant} aria-label={variant==="pass"?title:undefined} aria-labelledby={variant==="pass"?undefined:"modal-heading"} onCancel={close}
    onClick={e=>{if(e.target===ref.current) close()}}>
    <div className="sheet">
      <div className="modal-head">
        {variant!=="pass"&&<h2 tabIndex={-1} id="modal-heading">{title}</h2>}
        <IconButton label="Закрыть" onClick={close}>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M5 5L15 15M15 5L5 15"/></svg>
        </IconButton>
      </div>
      {children}
    </div>
  </dialog>
}
import {Children,type ComponentProps} from 'react'
import {bindWords} from './typography'

export function Prose({children,...props}:ComponentProps<'p'>){
  return <p {...props}>{Children.map(children,node=>typeof node==='string'?bindWords(node):node)}</p>
}
