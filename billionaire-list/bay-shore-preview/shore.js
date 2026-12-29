// Optional material pass for the original bayRiprap. No scene or physics edits.
(() => {
  const build = window.bayRiprap;
  if (!build) return;
  const button = document.createElement('button');
  button.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top,0px) + 8px);left:50%;transform:translateX(-50%);z-index:9999;border:1px solid #ffffff60;border-radius:18px;background:#14292fee;color:white;font:600 13px system-ui;padding:7px 14px;white-space:nowrap;cursor:pointer';
  button.textContent = 'Loading shoreline…';
  button.disabled = true;
  document.body.append(button);
  window.bayRiprap = function(T, root, stones, bed, grade) {
    const solid = build.apply(this, arguments);
    const rock = stones.material;
    // The existing loader fills these three slots asynchronously in any order.
    // Leave its fallback intact when a texture fails.
    let attempts = 0;
    const timer = setInterval(() => {
      if (++attempts >= 300) {
        clearInterval(timer);
        button.textContent = 'Original shoreline';
      }
      if (!bed.map || !rock.normalMap || !rock.roughnessMap) return;
      clearInterval(timer);
      const original = {
        normalMap: bed.normalMap, roughnessMap: bed.roughnessMap,
        normalScale: bed.normalScale, onBeforeCompile: bed.onBeforeCompile,
        customProgramCacheKey: bed.customProgramCacheKey
      };
      // Match the repeating diffuse UVs without changing rock sampler settings.
      function repeat(source) {
        const copy = source.clone();
        copy.wrapS = copy.wrapT = T.RepeatWrapping;
        copy.needsUpdate = true;
        return copy;
      }
      const finish = {
        normalMap: repeat(rock.normalMap), roughnessMap: repeat(rock.roughnessMap),
        normalScale: new T.Vector2(.58,.58),
        customProgramCacheKey: () => 'shore-bed-v1',
        onBeforeCompile(shader, renderer) {
          original.onBeforeCompile.call(this, shader, renderer);
          // Both bed vertices and seated rock centers use the bay's local Y.
          shader.vertexShader = 'varying float shoreY;\n' + shader.vertexShader.replace(
            '#include <project_vertex>', 'shoreY = transformed.y;\n#include <project_vertex>');
          shader.fragmentShader = 'varying float shoreY;\n' + shader.fragmentShader.replace(
            '#include <roughnessmap_fragment>', `
              #include <roughnessmap_fragment>
              float wetBed = 1.0 - smoothstep(.14, .94, shoreY);
              diffuseColor.rgb *= mix(vec3(1.), vec3(.47,.54,.58), wetBed);
              roughnessFactor = mix(clamp(.24 + .56 * roughnessFactor,.54,.89),
                                    .24 + .19 * roughnessFactor, wetBed);
            `);
        }
      };
      function show(enabled) {
        Object.assign(bed, enabled ? finish : original);
        bed.needsUpdate = true;
        button.setAttribute('aria-pressed', String(enabled));
        button.textContent = enabled ? 'Shoreline · Enhanced' : 'Shoreline · Original';
      }
      button.onclick = () => {
        show(button.getAttribute('aria-pressed') !== 'true');
        button.blur();
      };
      button.disabled = false;
      show(true);
    }, 100);
    return solid;
  };
})();
