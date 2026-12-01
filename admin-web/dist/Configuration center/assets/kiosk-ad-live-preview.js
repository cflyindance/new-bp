/* Read-only preview adapter. Never saves ads or invokes activity/transaction APIs. */
(function(root){
  'use strict';
  function mount(form,editor){
    var workspace=document.createElement('div');workspace.className='ad-create-workspace';form.before(workspace);workspace.append(form);
    var panel=document.createElement('aside');panel.className='ad-live-preview';panel.setAttribute('aria-label','广告实时预览');
    panel.innerHTML=`
      <div class="ad-live-preview__header">
        <div class="ad-live-preview__heading">
          <h2>实时预览</h2>
        </div>
        <div class="ad-live-preview__tools">
          <div class="create-type-toggle ad-live-preview__orientations" role="radiogroup" aria-label="预览方向">
            <label><input type="radio" name="adPreviewOrientation" value="landscape"><span>横版</span></label>
            <label><input type="radio" name="adPreviewOrientation" value="portrait"><span>竖版</span></label>
          </div>
          <button type="button" data-retry hidden>重试</button>
        </div>
      </div>
      <div class="ad-live-preview__stage">
        <p class="ad-live-preview__empty" role="status"></p>
        <div class="ad-live-preview__sizer" hidden>
          <div class="ad-live-preview__canvas"></div>
          <button type="button" class="ad-live-preview__video-toggle" data-video-toggle aria-label="播放视频" hidden></button>
        </div>
      </div>
      <div class="ad-live-preview__footer">
        <div class="ad-live-preview__pager">
          <button type="button" data-prev aria-label="上一张素材">‹</button>
          <span data-count aria-live="polite"></span>
          <button type="button" data-next aria-label="下一张素材">›</button>
        </div>
      </div>`;
    workspace.append(panel);
    var q=function(s){return panel.querySelector(s);},stage=q('.ad-live-preview__stage'),canvas=q('.ad-live-preview__canvas'),sizer=q('.ad-live-preview__sizer'),empty=q('.ad-live-preview__empty');
    var orientationControl=q('.ad-live-preview__orientations');
    var orientationInputs=orientationControl.querySelectorAll('input');
    var videoToggle=q('[data-video-toggle]');
    var videoPlaying=false,previewFailed=false,swipe=null;
    var selectedOrientation='',requestedIndex=null,index=0,visible=true,pending=0,frame=null,frameKey='',lastMediaKey='',lastPayload='',entries=[],slot=null,currentSpec=null,revision=0,readyTimer=0,dead=false,activeAsset='';
    function source(item){var value=item.url||item.dataUrl||item.src||'';return value?new URL(value,location.href).href:'';}
    function setVideoPlaying(value){
      videoPlaying=value;
      videoToggle.setAttribute('aria-label',value?'暂停视频':'播放视频');
    }
    function pauseVideo(){
      setVideoPlaying(false);
      if(frame)try{frame.contentWindow.KioskNativeAdPreview?.pause();}catch(e){}
      canvas.querySelector('video')?.pause();
    }
    function error(text){previewFailed=true;pauseVideo();empty.textContent=text;empty.classList.add('ad-live-preview__error');empty.hidden=false;sizer.hidden=true;q('[data-retry]').hidden=false;}
    function fit(){
      if(!currentSpec)return;
      var nativeCanvas=frameKey.startsWith('native:');
      var portrait=selectedOrientation==='portrait';
      var width=nativeCanvas?(portrait?1080:1920):currentSpec.width;
      var height=nativeCanvas?(portrait?1920:1080):currentSpec.height;
      var scale=Math.max(.01,Math.min((stage.clientWidth-48)/width,(stage.clientHeight-48)/height,1));
      sizer.style.width=width*scale+'px';
      sizer.style.height=height*scale+'px';
      canvas.style.width=width+'px';
      canvas.style.height=height+'px';
      canvas.style.transform='scale('+scale+')';
    }
    function clearFrame(){clearTimeout(readyTimer);revision++;frame=null;frameKey='';lastPayload='';lastMediaKey='';canvas.replaceChildren();}
    function nativePayload(){return {items:entries.map(function(e){return {url:source(e.item),type:e.item.type||'image',mime:e.item.file?.type||e.item.mime||undefined};}),index:index,effect:document.getElementById('transitionEffectSelect')?.value||'slide',playing:videoPlaying};}
    function sendNative(){if(previewFailed)return true;if(!frame||!visible)return;try{var api=frame.contentWindow.KioskNativeAdPreview;if(api){var payload=nativePayload(),key=JSON.stringify(payload);if(key!==lastPayload){lastPayload=key;api.render(payload);}var state=api.status();if(state==='media-error')error('素材加载失败，请检查或重新上传');else {empty.hidden=true;sizer.hidden=false;}return true;}if(frame.contentWindow.__KIOSK_NATIVE_STATUS__?.status==='error'){error('终端页面加载失败，请重试');return true;}}catch(e){error('终端页面加载失败，请重试');return true;}return false;}
    function pollNative(token,attempt){if(token!==revision||dead||!frame)return;if(sendNative())return;if(attempt>100){error('终端页面加载超时，请重试');return;}readyTimer=setTimeout(function(){pollNative(token,attempt+1);},100);}
    function render(){
      if(dead||!slot||!currentSpec)return;
      previewFailed=false;
      index=Math.max(0,Math.min(index,entries.length-1));
      var item=entries[index]?.item;
      var isVideo=item?.type==='video';
      var nextAsset=item?(item.assetId||source(item)):'';
      if(!isVideo||nextAsset!==activeAsset)setVideoPlaying(false);
      activeAsset=nextAsset;
      videoToggle.hidden=!isVideo;
      sizer.classList.toggle('ad-live-preview__sizer--swipeable',canSwipe());
      var screen=slot.code==='screensaver'&&((currentSpec.width===1080&&currentSpec.height===1920)||(currentSpec.width===1920&&currentSpec.height===1080)),home=slot.code==='home'&&((currentSpec.width===1080&&currentSpec.height===1250)||(currentSpec.width===1440&&currentSpec.height===1080))&&!isVideo;var nativeMode=slot.productLine==='Kiosk'&&(screen||home);
      q('[data-count]').textContent=entries.length?(index+1)+' / '+entries.length:'0 / 0';q('[data-prev]').disabled=q('[data-next]').disabled=entries.length<2;
      q('[data-retry]').hidden=true;empty.classList.remove('ad-live-preview__error');empty.hidden=entries.length>0;sizer.hidden=!entries.length;
      if(!entries.length){clearFrame();empty.textContent=selectedOrientation==='portrait'?'上传竖版素材后查看效果':'上传横版素材后查看效果';fit();return;}
      var key=(nativeMode?'native':'media')+':'+slot.id+':'+currentSpec.id;
      if(key!==frameKey){clearFrame();frameKey=key;if(nativeMode){frame=document.createElement('iframe');frame.title='Kiosk'+slot.name+'终端页面预览';frame.tabIndex=-1;frame.setAttribute('aria-hidden','true');var base=new URL('../brand-decoration-preview/native-app/index.html',location.href);base.searchParams.set('page',slot.code);base.searchParams.set('adPreview','1');base.searchParams.set('device',currentSpec.height>currentSpec.width?'android-24-1':'android-14-1');frame.addEventListener('load',function(){if(frame!==this||dead)return;lastPayload='';pollNative(revision,0);});frame.src=base.href;canvas.append(frame);empty.textContent='正在加载终端页面…';empty.hidden=false;sizer.hidden=true;pollNative(revision,0);}}
      if(nativeMode){sendNative();}else{
        var url=source(item),mediaKey=item.type+':'+url;
        if(mediaKey!==lastMediaKey){lastMediaKey=mediaKey;var media=document.createElement(isVideo?'video':'img');media.src=url;media.draggable=false;media.style.objectFit=currentSpec.fit||'contain';media.onerror=function(){if(canvas.firstElementChild===media)error('素材加载失败，请检查或重新上传');};if(isVideo){media.muted=true;media.loop=true;media.playsInline=true;media.controls=false;}else media.alt='当前广告素材';canvas.replaceChildren(media);}
        var video=canvas.querySelector('video');
        if(video){
          if(!videoPlaying||!visible||document.hidden)video.pause();
          else if(video.paused)video.play().catch(function(failure){
            if(failure.name!=='AbortError'&&videoPlaying&&canvas.firstElementChild===video)error('视频无法播放，请检查格式');
          });
        }
      }
      fit();
    }
    function update(){
      pending=0;
      if(dead)return;
      var previousSlot=slot;
      var previousSpec=currentSpec;
      slot=editor.snapshot();
      if(!slot?.specs.length)return;
      var available=new Set(slot.specs.map(function(spec){return spec.height>spec.width?'portrait':'landscape';}));
      if(!available.has(selectedOrientation))selectedOrientation=available.values().next().value;
      orientationInputs.forEach(function(input){
        input.disabled=!available.has(input.value);
        input.closest('label').hidden=input.disabled;
        input.checked=input.value===selectedOrientation;
      });

      currentSpec=editor.spec(selectedOrientation);
      entries=editor.mediaEntries().filter(function(entry){return entry.spec.id===currentSpec.id;});
      if(requestedIndex!==null){
        index=requestedIndex;
        requestedIndex=null;
      }else if(previousSlot?.id!==slot.id||previousSpec?.id!==currentSpec.id){
        index=0;
      }else if(activeAsset){
        var kept=entries.findIndex(function(entry){return (entry.item.assetId||source(entry.item))===activeAsset;});
        if(kept>=0)index=kept;
      }
      render();
    }
    function request(){if(!pending&&!dead)pending=requestAnimationFrame(update);}
    function step(delta){
      if(entries.length<2)return;
      index=(index+delta+entries.length)%entries.length;
      activeAsset='';
      render();
    }
    function canSwipe(){
      return entries.length>1&&entries.every(function(entry){return entry.item.type!=='video';});
    }
    function stopSwipe(event){
      if(!swipe||swipe.pointerId!==event.pointerId)return;
      swipe=null;
      sizer.classList.remove('ad-live-preview__sizer--swiping');
    }
    sizer.addEventListener('pointerdown',function(event){
      if(!event.isPrimary||event.button!==0||!canSwipe())return;
      swipe={pointerId:event.pointerId,x:event.clientX,y:event.clientY,asset:activeAsset};
      sizer.setPointerCapture(event.pointerId);
      sizer.classList.add('ad-live-preview__sizer--swiping');
    });
    sizer.addEventListener('pointerup',function(event){
      if(!swipe||swipe.pointerId!==event.pointerId)return;
      var start=swipe;
      stopSwipe(event);
      var horizontal=event.clientX-start.x;
      var vertical=event.clientY-start.y;
      if(start.asset===activeAsset&&canSwipe()&&Math.abs(horizontal)>=32&&Math.abs(horizontal)>Math.abs(vertical)){
        step(horizontal<0?1:-1);
      }
    });
    sizer.addEventListener('pointercancel',stopSwipe);
    sizer.addEventListener('lostpointercapture',stopSwipe);
    videoToggle.addEventListener('click',function(){
      if(entries[index]?.item.type!=='video')return;
      setVideoPlaying(!videoPlaying);
      render();
    });
    function selectOrientation(orientation,assetIndex){
      selectedOrientation=orientation;
      requestedIndex=assetIndex;
      activeAsset='';
      request();
    }
    orientationControl.addEventListener('change',function(event){
      selectOrientation(event.target.value,0);
    });
    q('[data-retry]').onclick=function(){clearFrame();render();};q('[data-prev]').onclick=function(){step(-1);};q('[data-next]').onclick=function(){step(1);};
    form.addEventListener('input',request);form.addEventListener('change',request);
    form.addEventListener('click',function(event){
      var tile=event.target.closest('[data-role][data-index]');
      if(!tile||event.target.closest('button'))return;
      selectOrientation(tile.dataset.role,Number(tile.dataset.index)||0);
    });
    var watchdog=setInterval(function(){if(visible&&frame&&!dead)sendNative();},500);
    var observer=new ResizeObserver(fit);observer.observe(stage);
    function visibility(){if(document.hidden)pauseVideo();else {lastPayload='';render();}}
    document.addEventListener('visibilitychange',visibility);
    root.addEventListener('pageshow',function(event){if(event.persisted){lastPayload='';request();}});
    root.addEventListener('pagehide',function(event){pauseVideo();clearTimeout(readyTimer);cancelAnimationFrame(pending);pending=0;if(event.persisted)return;dead=true;clearInterval(watchdog);observer.disconnect();document.removeEventListener('visibilitychange',visibility);});
    return {refresh:request,setVisible:function(value){
      visible=value;
      workspace.hidden=!value;
      document.body.classList.toggle('ad-create-content',value);
      if(!value)pauseVideo();
      else {lastPayload='';request();}
    }};
  }
  root.KioskAdLivePreview={mount:mount};
})(window);
