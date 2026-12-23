/* Exact Paper ColorPanels WebGL2 shader (MIT, @paper-design/shaders@0.0.84)
   Two crossed smoked-glass cobalt planes forming an architectural X over GrainGradient.
   Self-hosted locally with zero external imports, zero fetch, zero DOM injection. */
(() => {
  const mountEl = document.getElementById('hero-prism');
  if (!mountEl) return;

  const vertSrc = `#version 300 es
precision highp float;

layout(location = 0) in vec4 a_position;

uniform vec2 u_resolution;
uniform float u_pixelRatio;
uniform float u_originX;
uniform float u_originY;
uniform float u_worldWidth;
uniform float u_worldHeight;
uniform float u_fit;
uniform float u_scale;
uniform float u_rotation;
uniform float u_offsetX;
uniform float u_offsetY;

out vec2 v_objectUV;

vec3 getBoxSize(float boxRatio, vec2 givenBoxSize) {
  vec2 box = vec2(0.);
  box.x = boxRatio * min(givenBoxSize.x / boxRatio, givenBoxSize.y);
  float noFitBoxWidth = box.x;
  if (u_fit == 1.) {
    box.x = boxRatio * min(u_resolution.x / boxRatio, u_resolution.y);
  } else if (u_fit == 2.) {
    box.x = boxRatio * max(u_resolution.x / boxRatio, u_resolution.y);
  }
  box.y = box.x / boxRatio;
  return vec3(box, noFitBoxWidth);
}

void main() {
  gl_Position = a_position;

  vec2 uv = gl_Position.xy * .5;
  vec2 boxOrigin = vec2(.5 - u_originX, u_originY - .5);
  vec2 givenBoxSize = max(vec2(u_worldWidth, u_worldHeight), vec2(1.)) * u_pixelRatio;
  float r = u_rotation * 3.14159265358979323846 / 180.;
  mat2 graphicRotation = mat2(cos(r), sin(r), -sin(r), cos(r));
  vec2 graphicOffset = vec2(-u_offsetX, u_offsetY);

  vec2 fixedRatioBoxGivenSize = vec2(
    (u_worldWidth == 0.) ? u_resolution.x : givenBoxSize.x,
    (u_worldHeight == 0.) ? u_resolution.y : givenBoxSize.y
  );

  vec2 objectBoxSize = getBoxSize(1., fixedRatioBoxGivenSize).xy;
  vec2 objectWorldScale = u_resolution.xy / objectBoxSize;

  v_objectUV = uv;
  v_objectUV *= objectWorldScale;
  v_objectUV += boxOrigin * (objectWorldScale - 1.);
  v_objectUV += graphicOffset;
  v_objectUV /= u_scale;
  v_objectUV = graphicRotation * v_objectUV;
}
`;

  const fragSrc = `#version 300 es
precision highp float;

uniform float u_time;
uniform float u_scale;

uniform vec4 u_colors[7];
uniform float u_colorsCount;
uniform vec4 u_colorBack;
uniform float u_density;
uniform float u_angle1;
uniform float u_angle2;
uniform float u_length;
uniform bool u_edges;
uniform float u_blur;
uniform float u_fadeIn;
uniform float u_fadeOut;
uniform float u_gradient;

in vec2 v_objectUV;

out vec4 fragColor;

#define TWO_PI 6.28318530718
#define PI 3.14159265358979323846

const float zLimit = .5;

vec3 getPanel(float angle, vec2 uv, vec2 uvPx, float invLength, float aa) {
  float sinA = sin(angle);
  float cosA = cos(angle);

  float denom = sinA - uv.y * cosA;
  if (abs(denom) < 1e-4) return vec3(0.);

  float z = uv.y / denom;

  if (z <= 0. || z > zLimit) return vec3(0.);

  float zRatio = z / zLimit;
  float panelMap = 1. - zRatio;
  float x = uv.x * (cosA * z + 1.) * invLength;

  float zOffset = zRatio - .5;
  float left = -.5 + zOffset * u_angle1;
  float right = .5 - zOffset * u_angle2;
  float invDenom = 1. / denom;
  float dzRatio = sinA * invDenom * invDenom / zLimit;
  float dxdx = (cosA * z + 1.) * invLength;
  float dxdy = uv.x * cosA * dzRatio * zLimit * invLength;
  float aaLeft = max(aa, dot(abs(vec2(dxdx, dxdy - u_angle1 * dzRatio)), uvPx));
  float aaRight = max(aa, dot(abs(vec2(dxdx, dxdy + u_angle2 * dzRatio)), uvPx));
  float blur = 2. * panelMap * u_blur;
  float blurLeft = aaLeft + blur;
  float blurRight = aaRight + blur;

  float leftEdge1 = left - blurLeft;
  float leftEdge2 = left + .25 * blurLeft;
  float rightEdge1 = right - .25 * blurRight;
  float rightEdge2 = right + blurRight;

  float panel = smoothstep(leftEdge1, leftEdge2, x) * (1.0 - smoothstep(rightEdge1, rightEdge2, x));
  float mapPx = abs(dzRatio) * uvPx.y;
  panel *= mix(0., panel, smoothstep(0., max(.01 / u_scale, mapPx), panelMap));

  float midScreen = abs(sinA);
  if (u_edges == true) {
    panelMap = mix(.99, panelMap, panel * clamp(panelMap / max(.15 * (1. - pow(midScreen, .1)), 1e-4), 0.0, 1.0));
  } else if (midScreen < .07) {
    panel *= midScreen / .07;
  }

  return vec3(panel, panelMap, mapPx);
}

vec4 blendColor(vec4 colorA, float panelMask, float panelMap, float mapPx) {
  float fade = 1. - smoothstep(min(.97 - .97 * u_fadeIn, 1. - mapPx), 1., panelMap);
  fade *= smoothstep(-.2 * (1. - u_fadeOut), u_fadeOut, panelMap);

  vec3 blendedRGB = mix(vec3(0.), colorA.rgb, fade);
  float blendedAlpha = mix(0., colorA.a, fade);

  return vec4(blendedRGB, blendedAlpha) * panelMask;
}

void main() {
  vec2 uv = v_objectUV;
  uv *= 1.25;

  float t = .02 * u_time;
  t = fract(t);
  bool reverseTime = (t < 0.5);

  vec3 color = vec3(0.);
  float opacity = 0.;

  float aa = .005 / u_scale;
  vec2 uvPx = fwidth(uv);
  int colorsCount = int(u_colorsCount);

  vec4 premultipliedColors[7];
  for (int i = 0; i < 7; i++) {
    if (i >= colorsCount) break;
    vec4 c = u_colors[i];
    c.rgb *= c.a;
    premultipliedColors[i] = c;
  }

  float invLength = 1.5 / max(u_length, .001);
  int panelsNumber = 12;
  float densityNormalizer = 1.;
  if (colorsCount == 4) {
    panelsNumber = 16;
    densityNormalizer = 1.34;
  } else if (colorsCount == 5) {
    panelsNumber = 20;
    densityNormalizer = 1.67;
  } else if (colorsCount == 7) {
    panelsNumber = 14;
    densityNormalizer = 1.17;
  }

  float fPanelsNumber = float(panelsNumber);
  float panelGrad = 1. - clamp(u_gradient, 0., 1.);

  for (int set = 0; set < 2; set++) {
    bool isForward = (set == 0 && !reverseTime) || (set == 1 && reverseTime);
    if (!isForward) continue;

    for (int i = 0; i <= 20; i++) {
      if (i >= panelsNumber) break;
      int idx = panelsNumber - 1 - i;
      float offset = float(idx) / fPanelsNumber;
      if (set == 1) offset += .5;

      float densityFract = densityNormalizer * fract(t + offset);
      float angleNorm = densityFract / u_density;
      if (densityFract >= .5 || angleNorm >= .3) continue;

      float smoothDensity = clamp((.5 - densityFract) / .1, 0., 1.) * clamp(densityFract / .01, 0., 1.);
      float smoothAngle = clamp((.3 - angleNorm) / .05, 0., 1.);
      if (smoothDensity * smoothAngle < .001) continue;

      vec3 panel = getPanel(angleNorm * TWO_PI + PI, uv, uvPx, invLength, aa);
      if (panel[0] <= .001) continue;
      float panelMask = panel[0] * smoothDensity * smoothAngle;
      float panelMap = panel[1];

      int colorIdx = idx % colorsCount;
      int nextColorIdx = (idx + 1) % colorsCount;

      vec4 colorA = premultipliedColors[colorIdx];
      vec4 colorB = premultipliedColors[nextColorIdx];

      colorA = mix(colorA, colorB, max(0., smoothstep(.0, .45, panelMap) - panelGrad));
      vec4 blended = blendColor(colorA, panelMask, panelMap, panel[2]);
      color = blended.rgb + color * (1. - blended.a);
      opacity = blended.a + opacity * (1. - blended.a);
    }

    for (int i = 0; i <= 20; i++) {
      if (i >= panelsNumber) break;
      int idx = panelsNumber - 1 - i;
      float offset = float(idx) / fPanelsNumber;
      if (set == 0) offset += .5;

      float densityFract = densityNormalizer * fract(-t + offset);
      float angleNorm = -densityFract / u_density;
      if (densityFract >= .5 || angleNorm < -.3) continue;

      float smoothDensity = clamp((.5 - densityFract) / .1, 0., 1.) * clamp(densityFract / .01, 0., 1.);
      float smoothAngle = clamp((angleNorm + .3) / .05, 0., 1.);
      if (smoothDensity * smoothAngle < .001) continue;

      vec3 panel = getPanel(angleNorm * TWO_PI + PI, uv, uvPx, invLength, aa);
      float panelMask = panel[0] * smoothDensity * smoothAngle;
      if (panelMask <= .001) continue;
      float panelMap = panel[1];

      int colorIdx = (colorsCount - (idx % colorsCount)) % colorsCount;
      if (colorIdx < 0) colorIdx += colorsCount;
      int nextColorIdx = (colorIdx + 1) % colorsCount;

      vec4 colorA = premultipliedColors[colorIdx];
      vec4 colorB = premultipliedColors[nextColorIdx];

      colorA = mix(colorA, colorB, max(0., smoothstep(.0, .45, panelMap) - panelGrad));
      vec4 blended = blendColor(colorA, panelMask, panelMap, panel[2]);
      color = blended.rgb + color * (1. - blended.a);
      opacity = blended.a + opacity * (1. - blended.a);
    }
  }

  vec3 bgColor = u_colorBack.rgb * u_colorBack.a;
  color = color + bgColor * (1.0 - opacity);
  opacity = opacity + u_colorBack.a * (1.0 - opacity);

  color += 1. / 256. * (fract(sin(dot(.014 * gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453123) - .5);

  fragColor = vec4(color, opacity);
}
`;

  const hexToVec4 = (hex) => {
    const clean = hex.replace('#', '');
    return [
      parseInt(clean.slice(0, 2), 16) / 255,
      parseInt(clean.slice(2, 4), 16) / 255,
      parseInt(clean.slice(4, 6), 16) / 255,
      1.0,
    ];
  };

  function createArm(config) {
    const canvas = document.createElement('canvas');
    canvas.className = `stage__prism-arm stage__prism-arm--${config.id}`;
    canvas.setAttribute('aria-hidden', 'true');
    mountEl.appendChild(canvas);

    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      premultipliedAlpha: true,
    });
    if (!gl) {
      canvas.remove();
      return null;
    }

    function compile(type, source) {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, source);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    const vs = compile(gl.VERTEX_SHADER, vertSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fragSrc);
    if (!vs || !fs) {
      canvas.remove();
      return null;
    }

    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      canvas.remove();
      return null;
    }
    gl.useProgram(program);

    const quad = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const loc = {
      resolution: gl.getUniformLocation(program, 'u_resolution'),
      pixelRatio: gl.getUniformLocation(program, 'u_pixelRatio'),
      time: gl.getUniformLocation(program, 'u_time'),
      colorBack: gl.getUniformLocation(program, 'u_colorBack'),
      colors: gl.getUniformLocation(program, 'u_colors') || gl.getUniformLocation(program, 'u_colors[0]'),
      colorsCount: gl.getUniformLocation(program, 'u_colorsCount'),
      density: gl.getUniformLocation(program, 'u_density'),
      angle1: gl.getUniformLocation(program, 'u_angle1'),
      angle2: gl.getUniformLocation(program, 'u_angle2'),
      length: gl.getUniformLocation(program, 'u_length'),
      edges: gl.getUniformLocation(program, 'u_edges'),
      blur: gl.getUniformLocation(program, 'u_blur'),
      fadeIn: gl.getUniformLocation(program, 'u_fadeIn'),
      fadeOut: gl.getUniformLocation(program, 'u_fadeOut'),
      gradient: gl.getUniformLocation(program, 'u_gradient'),
      scale: gl.getUniformLocation(program, 'u_scale'),
      rotation: gl.getUniformLocation(program, 'u_rotation'),
      offsetX: gl.getUniformLocation(program, 'u_offsetX'),
      offsetY: gl.getUniformLocation(program, 'u_offsetY'),
      fit: gl.getUniformLocation(program, 'u_fit'),
      originX: gl.getUniformLocation(program, 'u_originX'),
      originY: gl.getUniformLocation(program, 'u_originY'),
      worldWidth: gl.getUniformLocation(program, 'u_worldWidth'),
      worldHeight: gl.getUniformLocation(program, 'u_worldHeight'),
    };

    const flatColors = new Float32Array(7 * 4);
    const vecColors = config.colors.map(hexToVec4);
    for (let i = 0; i < vecColors.length; i += 1) {
      flatColors[i * 4] = vecColors[i][0];
      flatColors[i * 4 + 1] = vecColors[i][1];
      flatColors[i * 4 + 2] = vecColors[i][2];
      flatColors[i * 4 + 3] = vecColors[i][3];
    }

    const transparent = new Float32Array([0, 0, 0, 0]);
    let dpr = 1;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    }

    function draw(state, elapsed) {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(loc.resolution, canvas.width, canvas.height);
      gl.uniform1f(loc.pixelRatio, dpr);
      gl.uniform1f(loc.time, elapsed);
      gl.uniform4fv(loc.colorBack, transparent);
      gl.uniform4fv(loc.colors, flatColors);
      gl.uniform1f(loc.colorsCount, vecColors.length);
      gl.uniform1f(loc.density, 0.9);
      gl.uniform1f(loc.angle1, 0.0);
      gl.uniform1f(loc.angle2, 0.0);
      gl.uniform1f(loc.length, 2.6);
      gl.uniform1i(loc.edges, 0);
      gl.uniform1f(loc.blur, 0.03);
      gl.uniform1f(loc.fadeIn, 0.92);
      gl.uniform1f(loc.fadeOut, 0.92);
      gl.uniform1f(loc.gradient, 0.85);
      gl.uniform1f(loc.scale, state.scale);
      gl.uniform1f(loc.rotation, state.rotation);
      gl.uniform1f(loc.offsetX, state.offsetX);
      gl.uniform1f(loc.offsetY, state.offsetY);
      gl.uniform1f(loc.fit, 1.0);
      gl.uniform1f(loc.originX, 0.5);
      gl.uniform1f(loc.originY, 0.5);
      gl.uniform1f(loc.worldWidth, 0.0);
      gl.uniform1f(loc.worldHeight, 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    return {
      canvas,
      resize,
      draw,
      speed: config.speed,
      elapsed: config.startElapsed,
      presets: config.presets,
      current: { ...config.presets[0] },
      target: config.presets[0],
    };
  }

  mountEl.replaceChildren();

  const armA = createArm({
    id: 'a',
    colors: ['#0A182B', '#173B66', '#2F69A8', '#4E8DD1', '#0B1C32'],
    speed: 0.14,
    startElapsed: 2.8,
    presets: [
      { rotation: -55, scale: 0.56, offsetX: 0.16, offsetY: 0.0 },
      { rotation: -64, scale: 0.62, offsetX: 0.08, offsetY: -0.06 },
      { rotation: -72, scale: 0.66, offsetX: 0.2, offsetY: 0.05 },
      { rotation: -80, scale: 0.7, offsetX: 0.12, offsetY: 0.0 },
    ],
  });

  const armB = createArm({
    id: 'b',
    colors: ['#091628', '#143359', '#285C96', '#447EC0', '#0A192E'],
    speed: 0.12,
    startElapsed: 5.1,
    presets: [
      { rotation: 55, scale: 0.56, offsetX: 0.16, offsetY: 0.0 },
      { rotation: 64, scale: 0.62, offsetX: 0.08, offsetY: 0.06 },
      { rotation: 72, scale: 0.66, offsetX: 0.2, offsetY: -0.05 },
      { rotation: 80, scale: 0.7, offsetX: 0.12, offsetY: 0.0 },
    ],
  });

  const arms = [armA, armB].filter(Boolean);
  if (!arms.length) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pageIds = ['overview', 'thesis', 'firm', 'portfolio'];
  const hashIdx = pageIds.indexOf(window.location.hash.replace('#', ''));
  const startIdx = hashIdx >= 0 ? hashIdx : 0;

  arms.forEach((arm) => {
    arm.target = arm.presets[startIdx];
    arm.current = { ...arm.target };
    arm.resize();
  });

  let lastNow = 0;
  function step(now) {
    const dt = lastNow ? Math.min(0.05, (now - lastNow) / 1000) : 0.016;
    lastNow = now;
    const ease = 1 - Math.exp(-3.2 * dt);

    arms.forEach((arm) => {
      let maxDiff = 0;
      ['rotation', 'scale', 'offsetX', 'offsetY'].forEach((key) => {
        const diff = arm.target[key] - arm.current[key];
        arm.current[key] += diff * ease;
        maxDiff = Math.max(maxDiff, Math.abs(diff));
      });
      const boost = Math.min(0.28, maxDiff * 0.012);
      arm.elapsed += dt * ((reducedMotion ? 0 : arm.speed) + boost);
      arm.draw(arm.current, arm.elapsed);
    });

    if (!reducedMotion) {
      requestAnimationFrame(step);
    }
  }

  window.addEventListener('resize', () => {
    arms.forEach((arm) => {
      arm.resize();
      if (reducedMotion) arm.draw(arm.current, arm.elapsed);
    });
  });

  window.addEventListener('xplorer:pagechange', (event) => {
    const idx = Math.max(0, Math.min(3, event.detail?.index ?? 0));
    arms.forEach((arm) => {
      arm.target = arm.presets[idx];
      if (reducedMotion) {
        arm.current = { ...arm.target };
        arm.draw(arm.current, arm.elapsed);
      }
    });
  });

  // Subtle mobile scroll shift when sections stack vertically
  window.addEventListener(
    'scroll',
    () => {
      if (window.matchMedia('(min-width: 861px)').matches) return;
      const ratio = Math.min(1, window.scrollY / Math.max(1, window.innerHeight * 0.9));
      if (armA) {
        armA.target = {
          rotation: -55 - ratio * 12,
          scale: 0.56 + ratio * 0.08,
          offsetX: 0.16 - ratio * 0.06,
          offsetY: 0,
        };
      }
      if (armB) {
        armB.target = {
          rotation: 55 + ratio * 12,
          scale: 0.56 + ratio * 0.08,
          offsetX: 0.16 - ratio * 0.06,
          offsetY: 0,
        };
      }
    },
    { passive: true }
  );

  if (reducedMotion) {
    arms.forEach((arm) => arm.draw(arm.current, arm.elapsed));
  } else {
    requestAnimationFrame(step);
  }
})();
