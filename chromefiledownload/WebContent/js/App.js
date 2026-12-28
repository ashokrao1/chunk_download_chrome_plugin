jQuery(function($) {
	'use strict';

	/*Enums for the App*/
	var enums = {
			http_get: "GET",
			http_head: "HEAD",
			thread_count: 5
	};

	/**
	 * Utility class for the App
	 */
	var util = {
			/*Util Module*/
			connector: function(oData, callback){
				var sUrl = oData.url || "",
				oHeaders = oData.headers || {},
				sMethod = oData.method;

				$.ajax({
					url: sUrl,
					type: sMethod,
					headers: oHeaders,
					success: function(){
						callback.apply( null, arguments );
					},
					error: function(xhr){ if(oData.onError){ oData.onError(xhr); } }
				});

			}
	};

	var App = {
			init: function() {
				/**
				 * get view elements and store
				 */
				this.url = "";

				this.cacheElements();
				this.bindEvents();
			},
			cacheElements: function() {
				this.$App = $('#app');

				//URL and buttons
				this.$input = this.$App.find('#search');
				this.$download = this.$App.find("#download");

				this.$document = $(window.document);
			},
			bindEvents: function() {
				/**
				 * Event registration for search
				 * optimization: call search once user finishes typing
				 * have given 500ms delay to register a callback
				 * registers only once by debounce method on typing letters
				 */
				this.$download.on("click", this.download.bind(this));


			},
			_status: function(msg){ var el=document.getElementById("status"); if(el){ el.textContent=msg; } },
			download: function(e){
				//get URL and validate
				this.url = this.$input.val().trim();
			try { var parsed = new URL(this.url); if (parsed.protocol !== "https:") { this._status("Enter a valid https:// URL."); return; } this.url = parsed.href; } catch (e) { this._status("Enter a valid https:// URL."); return; } this._status("Checking file..."); this.$download.prop("disabled", true);

				/**
				 * A call with HTTP method HEAD
				 * returns all the response headers but not the payload
				 * Range is set in request headers to check if the Server supports the chunked downlaod
				 */
				util.connector({
					"method": enums.http_head,
					"url": this.url,
					"headers": {
						"Range" : "bytes=0-"
					}
				, "onError": $.proxy(function(){ this.$download.prop("disabled", false); this._status("Could not reach that URL. Check it and try again."); }, this) }, $.proxy(this._onGettingFilesize, this));
			},
			_onGettingFilesize: function(data, success, xhr){
				/**
				 * Call back for the HTTP method HEAD
				 * if response code is 206 then the server supports chunked download
				 * process with multiple thread
				 */
				if(xhr.statusCode().status === 206 && parseInt(xhr.getResponseHeader("Content-Length"),10) >= enums.thread_count){
					//supports partial content
					var sLength = xhr.getResponseHeader("Content-Length"),//bytes
					iLength = parseInt(sLength),
					iRange = Math.floor(iLength/enums.thread_count),
					that = this,
					mime = xhr.getResponseHeader("Content-type"),
					fileName = (function(u){ var n = u.substring(u.lastIndexOf('/')+1).split(/[?#]/)[0]; try { n = decodeURIComponent(n); } catch(e) {} return n.replace(/[\\/:*?"<>|]/g, '_') || 'download'; })(this.url),
					aWorkers = [], //array to store worker instances
					aBlobs = []; //array to store blob instances from each worker thread

					/*var aRange = [];
					aRange.push(0); //0
					aRange.push(iRange);// 0 - iRange

					aRange.push(iRange*2);//(iRange[0] + 1) to iRange*2
					aRange.push(iRange*3);//(iRange[0] + 1) to iRange*2
					aRange.push(iRange*4);//(iRange[0] + 1) to iRange*2
					aRange.push(iLength);//iRange*2 + 1 to ContentLength
					 */					



					for(var i = 0; i < enums.thread_count; i++){
						//closure to remember the context 
						(function(i){

							/**
							 * determine starting byte and end byte for chunk download
							 */
							var start, end;
							// Even partition: ranges exactly cover [0, iLength), incl. tiny files.
							start = Math.floor(i * iLength / enums.thread_count);
							end = Math.floor((i + 1) * iLength / enums.thread_count) - 1;

							//create i th worker with worker.js file
							aWorkers[i] = new Worker("js/worker.js");
							/**
							 * data required for each thread:
							 * HTTP method
							 * start byte for chunked downlaod
							 * end byte for chunk download
							 * mime type - received from HEAD
							 */
							var data = {
									method: enums.http_get,
									url : that.url,
									start: start,
									end: end,
									mime: mime
							};
							/**
							 * callback for worker thread on completing the job
							 */
							aWorkers[i].onmessage = function(e) {

								/**
								 * store blob data in array for each thread
								 */
								if(!e.data || !e.data.ok){
								for(var k = 0; k < enums.thread_count; k++){ if(aWorkers[k]){ aWorkers[k].terminate(); } }
								that.$download.prop("disabled", false);
								that._status("Download failed (chunk " + (i + 1) + "). The server may not support range requests.");
								return;
							}
							aBlobs[i] = e.data.blob;

								/**
								 * check if all the threads have returned data
								 */
								var bCheck = true;
								for(var j = 0; j < enums.thread_count; j++){
									if(!aBlobs[j]){
										//not all threads have returned data
										bCheck = false;
										break;
									}
								}

								if(bCheck){
								var total = aBlobs.reduce(function(sum, b){ return sum + b.size; }, 0);
								if(total !== iLength){
									that.$download.prop("disabled", false);
									that._status("Download incomplete: got " + total + " of " + iLength + " bytes. Try again.");
									return;
								}
									/**
									 * create a file by merging chunks
									 */
									var finalBlob = new Blob(aBlobs, {type: mime}),
									a = document.createElement("a"),
									sObjUrl = URL.createObjectURL(finalBlob);

									//append the hyperlink to document
									document.body.appendChild(a);
									a.href = sObjUrl;
									a.download = fileName;
									//trigger download on the blob
									a.click();
									that.$download.prop("disabled", false);
									that._status("Download started.");
									setTimeout(function(){ window.URL.revokeObjectURL(sObjUrl); }, 1000);
								}
								/**
								 * terminate the worker thread on completing the job
								 */
								aWorkers[i].terminate();

							}
							/**
							 * start the worker thread
							 */
							aWorkers[i].postMessage(data);
						})(i);
					}
				}else{
					/**
					 * Server doesnt support chunked download
					 * fallback: do normal download
					 **/
					var link = document.createElement("a");

					//append the hyperlink to document
					document.body.appendChild(link);
					link.href = this.url;
					link.target = "_blank";
					link.rel = "noopener noreferrer";
					link.download = this.url.substring(this.url.lastIndexOf('/')+1).split(/[?#]/)[0];
					this.$download.prop("disabled", false);
					this._status("Server does not support chunked download; started normal download.");
					//trigger download on the blob
					link.click();
					
				}
			}

	};
	//call the init method
	App.init();


});