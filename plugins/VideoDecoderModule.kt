package app.veda.mobile

import android.os.Handler
import android.os.Looper
import android.view.View
import android.view.ViewGroup
import com.brentvatne.exoplayer.ReactExoplayerView
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.UIManagerHelper

class VideoDecoderModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {

    private val mainHandler = Handler(Looper.getMainLooper())

    private fun video(tag: Int): ReactExoplayerView? {
        val uiManager = UIManagerHelper.getUIManagerForReactTag(reactApplicationContext, tag) ?: return null
        val view = uiManager.resolveView(tag) ?: return null
        return findVideo(view)
    }

    private fun findVideo(view: View?): ReactExoplayerView? {
        if (view is ReactExoplayerView) return view
        if (view is ViewGroup) {
            for (i in 0 until view.childCount) {
                findVideo(view.getChildAt(i))?.let { return it }
            }
        }
        return null
    }

    @ReactMethod
    fun getStatus(tag: Int, promise: Promise) {
        mainHandler.post {
            try {
                promise.resolve(video(tag)?.videoDecoderStatus)
            } catch (error: Exception) {
                promise.reject("DECODER_STATUS", error.message ?: "Unknown error", error)
            }
        }
    }

    @ReactMethod
    fun setMode(tag: Int, mode: String, promise: Promise) {
        mainHandler.post {
            try {
                val view = video(tag) ?: throw IllegalStateException("Video player is unavailable")
                val restarting = view.setVideoDecoderMode(mode)
                val status = view.videoDecoderStatus
                status.putBoolean("restarting", restarting)
                promise.resolve(status)
            } catch (error: Exception) {
                promise.reject("DECODER_UNAVAILABLE", error.message ?: "Unknown error", error)
            }
        }
    }

    override fun getName() = "VideoDecoder"
}
