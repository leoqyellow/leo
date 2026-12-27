// Shared Qmai capture for the Surge bundle. Keep the standalone scripts' storage keys.
(function () {
    function parse(text) {
        try { return JSON.parse(text || '{}') || {}; } catch (_) { return {}; }
    }
    try {
        if (typeof $request === 'undefined' || !$request) return;
        const args = String(typeof $argument === 'string' ? $argument : '').split('&');
        if (!args.includes('capture=1')) return;
        const headers = {};
        for (const [k,v] of Object.entries($request.headers || {})) headers[k.toLowerCase()] = v;
        const response = typeof $response !== 'undefined' && $response;
        const data = response ? parse($response.body).data || {} : {};
        const login = data.loginToken || {};
        const shop = data.store || login.store || {};
        const ref = String(headers.referer || '').match(/servicewechat\.com\/(wx[a-z0-9]+)\//i);
        const query = String($request.url || '').match(/[?&]appid=([^&#]+)/i);
        const apps = [ref && ref[1],query && query[1]].filter(Boolean);
        const stores = [headers['store-id'],shop.storeId,shop.id].filter(Boolean).map(String);
        const brands = [
            ['mlnb','茉莉奶白','wx17102e91e70c9b9b','217777','mlnb_qx_state_v1'],
            ['laoniangjiu','老娘舅','wx6970ed1a10abf76e','32090','laoniangjiu_surge_auth_v1']
        ];
        // Never assign a session if the app cannot be identified or the two brands disagree.
        const candidates = brands.filter(([,title,id,store]) =>
            apps.includes(id) || stores.includes(store) || String(shop.name || '').includes(title));
        if (candidates.length !== 1) return;
        const [name,title,appId,storeId,key] = candidates[0];
        if (apps.some(id=>id!==appId) || !args.includes(name+'=1')) return;
        if (!response && /\/account-center\/oauth\//.test($request.url)) return;
        const token = String((response ? data.token || login.token || (data.data || {}).token ||
            data.access_token : headers['qm-user-token']) || '').trim();
        if (!token || (name==='mlnb' && token.length<20)) return;
        const state = parse($persistentStore.read(key));
        const now = Date.now();
        const changed = token !== state.token;
        const first = !state.token;
        if (name==='mlnb') {
            state.storeId = storeId;
            state.capturedAt = now;
            if (changed) state.lastAuthNotifyDate = '';
        } else {
            state.storeId = stores.find(id=>/^\d+$/.test(id)) || state.storeId || storeId;
            state.updatedAt = now;
            if (response) state.loginAt = now;
        }
        state.token = token;
        const notify = args.includes('notify=1') && changed && now - Number(state.bundleNotice || 0) >= 60000;
        if (notify) state.bundleNotice = now;
        if ($persistentStore.write(JSON.stringify(state),key) === false) {
            if (args.includes('notify=1')) $notification.post(title,'凭据保存失败','请检查 Surge 存储');
        } else if (notify) {
            $notification.post(title,first?'登录凭据已保存':'登录凭据已更新','将按原定时间签到');
        }
    } catch (_) { console.log('签到合集：无法读取会员信息'); }
    finally { $done({}); }
})();
