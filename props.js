/**
 * props.js — Modular 3D prop builders (backProp, headProp, handProp).
 * Uses dependency injection so Vite/Oxc bundles cleanly without duplicating Three.js.
 */
export function createPropsModule({
  THREE,
  RoundedBoxGeometry,
  MAT,
  CHARACTER_PARTS,
  enableShadows,
  getState,
}) {
  function buildDragonslayerSword() {
    const g = new THREE.Group();
    g.name = 'prop_dragonslayer_sword';

    // Main massive forged dark iron slab core (ExtrudeGeometry with bold bevel)
    const coreShape = new THREE.Shape();
    const cw = 0.3;
    coreShape.moveTo(-cw, 0.24);
    coreShape.lineTo(cw, 0.24);
    coreShape.lineTo(cw * 0.9, -2.26);
    coreShape.lineTo(0, -2.92);
    coreShape.lineTo(-cw * 0.9, -2.26);
    coreShape.closePath();

    const coreGeo = new THREE.ExtrudeGeometry(coreShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.028,
      bevelSize: 0.022,
      bevelSegments: 2,
    });
    coreGeo.translate(0, 0, -0.08);
    g.add(new THREE.Mesh(coreGeo, MAT.swordCore));

    // Sharpened forged-steel outer blade edges
    const bladeShape = new THREE.Shape();
    const bw = 0.45;
    bladeShape.moveTo(-bw, 0.26);
    bladeShape.lineTo(bw, 0.26);
    bladeShape.lineTo(bw * 0.88, -2.28);
    bladeShape.lineTo(0, -3.14);
    bladeShape.lineTo(-bw * 0.88, -2.28);
    bladeShape.closePath();

    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.024,
      bevelSize: 0.016,
      bevelSegments: 2,
    });
    bladeGeo.translate(0, 0, -0.03);
    g.add(new THREE.Mesh(bladeGeo, MAT.swordEdge));

    // Heavy rectangular forged iron crossguard collar with rivets
    const guard = new THREE.Mesh(
      new RoundedBoxGeometry(1.04, 0.26, 0.32, 2, 0.035),
      MAT.gutsArmorTrim
    );
    guard.position.set(0, 0.36, 0);
    g.add(guard);

    for (const sx of [-0.36, -0.18, 0.18, 0.36]) {
      const rivet = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.024, 0.36, 8),
        MAT.swordEdge
      );
      rivet.rotation.x = Math.PI / 2;
      rivet.position.set(sx, 0.36, 0);
      g.add(rivet);
    }

    const mountCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.13, 0.2, 16),
      MAT.gutsArmorTrim
    );
    mountCollar.position.set(0, 0.54, 0);
    g.add(mountCollar);

    // Long two-handed wrapped hilt grip
    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.08, 1.18, 18),
      MAT.swordGrip
    );
    grip.position.set(0, 1.14, 0);
    g.add(grip);

    for (let i = 0; i < 9; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.08, 0.015, 8, 18),
        MAT.gutsLeather
      );
      ring.rotation.x = Math.PI / 2 + 0.22;
      ring.position.set(0, 0.68 + i * 0.115, 0);
      g.add(ring);
    }

    // Heavy pommel block & steel loop
    const pommel = new THREE.Mesh(
      new RoundedBoxGeometry(0.24, 0.17, 0.24, 2, 0.04),
      MAT.gutsArmorTrim
    );
    pommel.position.set(0, 1.74, 0);
    g.add(pommel);

    const pommelLoop = new THREE.Mesh(
      new THREE.TorusGeometry(0.088, 0.022, 8, 16),
      MAT.swordEdge
    );
    pommelLoop.position.set(0, 1.88, 0);
    g.add(pommelLoop);

    g.position.set(-0.26, 0.78, -0.14);
    g.rotation.set(0.08, 0.08, 0.54);

    return enableShadows(g);
  }

  function buildStrawHat() {
    const g = new THREE.Group();
    g.name = 'prop_straw_hat';

    const hatPts = [
      new THREE.Vector2(0.005, 0.49),
      new THREE.Vector2(0.24, 0.48),
      new THREE.Vector2(0.45, 0.41),
      new THREE.Vector2(0.58, 0.28),
      new THREE.Vector2(0.635, 0.13),
      new THREE.Vector2(0.65, 0.025),
      new THREE.Vector2(0.8, -0.025),
      new THREE.Vector2(0.99, -0.068),
      new THREE.Vector2(1.17, -0.072),
      new THREE.Vector2(1.26, -0.048),
    ];
    const hatGeo = new THREE.LatheGeometry(hatPts, 72);
    const hp = hatGeo.attributes.position;
    for (let i = 0; i < hp.count; i++) {
      const x = hp.getX(i);
      const z = hp.getZ(i);
      const r = Math.hypot(x, z);
      if (r > 0.68) {
        const t = Math.min(1, (r - 0.68) / 0.58);
        const ang = Math.atan2(x, z);
        const wave = Math.cos(ang * 2) * 0.026 * t - Math.sin(ang * 3) * 0.008 * t;
        hp.setY(i, hp.getY(i) + wave);
      }
    }
    hatGeo.computeVertexNormals();
    g.add(new THREE.Mesh(hatGeo, MAT.strawHat));

    const rimGeo = new THREE.TorusGeometry(1.255, 0.026, 12, 72);
    rimGeo.rotateX(Math.PI / 2);
    const rp = rimGeo.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      const x = rp.getX(i);
      const z = rp.getZ(i);
      const ang = Math.atan2(x, z);
      rp.setY(i, rp.getY(i) + Math.cos(ang * 2) * 0.026 - Math.sin(ang * 3) * 0.008);
    }
    rimGeo.computeVertexNormals();
    const rimTorus = new THREE.Mesh(rimGeo, MAT.strawHat);
    rimTorus.position.y = -0.048;
    g.add(rimTorus);

    const bandPts = [
      new THREE.Vector2(0.654, 0.015),
      new THREE.Vector2(0.652, 0.085),
      new THREE.Vector2(0.642, 0.158),
    ];
    g.add(new THREE.Mesh(new THREE.LatheGeometry(bandPts, 64), MAT.strawBandRed));

    const strapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.59, 0.0, 0.04),
      new THREE.Vector3(-0.55, -0.2, -0.48),
      new THREE.Vector3(0.0, -0.3, -0.74),
      new THREE.Vector3(0.55, -0.2, -0.48),
      new THREE.Vector3(0.59, 0.0, 0.04),
    ]);
    g.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(strapCurve, 24, 0.016, 6, false),
        MAT.luffySandalStrap
      )
    );

    const currentState = getState();
    const hairMeta = CHARACTER_PARTS.hair[currentState.hair] || CHARACTER_PARTS.hair.luffy;
    g.position.set(0, 0.34 + hairMeta.hatLiftY, -0.03);
    g.rotation.x = -0.17 + hairMeta.hatExtraTilt;

    return enableShadows(g);
  }

  function buildWhiteDaisyProp() {
    const g = new THREE.Group();
    g.name = 'whiteDaisyProp';

    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.44, -0.02),
      new THREE.Vector3(0.015, -0.1, 0.0),
      new THREE.Vector3(-0.01, 0.24, 0.02),
      new THREE.Vector3(0, 0.56, 0.05),
    ]);
    g.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(stemCurve, 18, 0.022, 8, false),
        MAT.daisyStem
      )
    );

    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.quadraticCurveTo(0.09, 0.05, 0.16, 0.16);
    leafShape.quadraticCurveTo(0.05, 0.14, 0, 0);
    const leafGeo = new THREE.ExtrudeGeometry(leafShape, {
      depth: 0.014,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.004,
      bevelThickness: 0.004,
    });
    const leaf = new THREE.Mesh(leafGeo, MAT.daisyStem);
    leaf.position.set(0.0, 0.06, 0.0);
    leaf.rotation.set(0.25, 0.35, -0.2);
    g.add(leaf);

    const bloom = new THREE.Group();
    bloom.position.set(0, 0.56, 0.05);
    bloom.rotation.x = 0.26;
    g.add(bloom);

    const calyx = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.032, 0.055, 16),
      MAT.daisyStem
    );
    calyx.rotation.x = Math.PI / 2;
    calyx.position.z = -0.028;
    bloom.add(calyx);

    const center = new THREE.Mesh(
      new THREE.SphereGeometry(0.088, 20, 14),
      MAT.daisyCenter
    );
    center.scale.set(1, 1, 0.52);
    center.position.z = 0.012;
    bloom.add(center);

    const petalShape = new THREE.Shape();
    petalShape.moveTo(-0.022, 0);
    petalShape.quadraticCurveTo(-0.048, 0.11, -0.032, 0.21);
    petalShape.quadraticCurveTo(0, 0.255, 0.032, 0.21);
    petalShape.quadraticCurveTo(0.048, 0.11, 0.022, 0);
    petalShape.closePath();

    const petalGeo = new THREE.ExtrudeGeometry(petalShape, {
      depth: 0.011,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.004,
      bevelThickness: 0.004,
    });
    petalGeo.translate(0, 0.045, -0.005);

    const petalCount = 14;
    for (let i = 0; i < petalCount; i++) {
      const ang = (i / petalCount) * Math.PI * 2;
      const petal = new THREE.Mesh(petalGeo, MAT.daisyPetal);
      petal.rotation.z = ang;
      petal.rotation.x = -0.1 + (i % 2 === 0 ? 0.04 : -0.02);
      petal.position.z = (i % 2) * 0.006;
      bloom.add(petal);
    }

    g.rotation.set(0.14, 0.16, 0.18);
    g.userData.uprightInWorld = true;
    return enableShadows(g);
  }

  function createPlayingCardFaceTexture(rank) {
    const w = 512;
    const h = 768;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    // Warm ivory linen playing card stock
    ctx.fillStyle = '#faf8f2';
    ctx.fillRect(0, 0, w, h);

    // Subtle fine inner border frame
    ctx.strokeStyle = rank === 'J' ? '#9e7b2f' : '#1b1d24';
    ctx.lineWidth = 6;
    ctx.strokeRect(26, 26, w - 52, h - 52);

    ctx.strokeStyle = 'rgba(20, 22, 28, 0.16)';
    ctx.lineWidth = 2;
    ctx.strokeRect(38, 38, w - 76, h - 76);

    function drawSpade(cx, cy, scale, color = '#13151c') {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -56);
      ctx.bezierCurveTo(22, -26, 52, -4, 46, 24);
      ctx.bezierCurveTo(42, 44, 16, 46, 4, 30);
      ctx.lineTo(14, 56);
      ctx.lineTo(-14, 56);
      ctx.lineTo(-4, 30);
      ctx.bezierCurveTo(-16, 46, -42, 44, -46, 24);
      ctx.bezierCurveTo(-52, -4, -22, -26, 0, -56);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Corner indices (Top-Left + inverted Bottom-Right)
    function drawCornerIndex(x, y, flip) {
      ctx.save();
      ctx.translate(x, y);
      if (flip) ctx.rotate(Math.PI);
      ctx.fillStyle = '#13151c';
      ctx.font = 'bold 88px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(rank, 0, 0);
      drawSpade(0, 108, 0.42, '#13151c');
      ctx.restore();
    }

    drawCornerIndex(74, 48, false);
    drawCornerIndex(w - 74, h - 48, true);

    if (rank === 'A') {
      // Iconic oversized ornamental Ace of Spades centerpiece
      ctx.strokeStyle = 'rgba(139, 0, 0, 0.35)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 146, 0, Math.PI * 2);
      ctx.stroke();

      drawSpade(w / 2, h / 2 - 4, 2.35, '#13151c');

      // Crisp inner highlight & diamond core inside Ace spade
      ctx.fillStyle = '#b48a34';
      ctx.beginPath();
      ctx.moveTo(w / 2, h / 2 - 22);
      ctx.lineTo(w / 2 + 16, h / 2);
      ctx.lineTo(w / 2, h / 2 + 22);
      ctx.lineTo(w / 2 - 16, h / 2);
      ctx.closePath();
      ctx.fill();
    } else {
      // Stylized Jack of Spades court card box & royal badge
      ctx.fillStyle = '#f2ede0';
      ctx.fillRect(108, 128, w - 216, h - 256);
      ctx.strokeStyle = '#9e7b2f';
      ctx.lineWidth = 5;
      ctx.strokeRect(108, 128, w - 216, h - 256);

      // Crimson & gold court diamonds top/bottom
      ctx.fillStyle = '#8b0000';
      ctx.fillRect(122, 142, w - 244, 62);
      ctx.fillRect(122, h - 204, w - 244, 62);

      // Gold crown emblem & spade core
      ctx.fillStyle = '#d4af37';
      ctx.beginPath();
      ctx.moveTo(w / 2 - 58, h / 2 - 36);
      ctx.lineTo(w / 2 - 44, h / 2 - 96);
      ctx.lineTo(w / 2 - 18, h / 2 - 58);
      ctx.lineTo(w / 2, h / 2 - 110);
      ctx.lineTo(w / 2 + 18, h / 2 - 58);
      ctx.lineTo(w / 2 + 44, h / 2 - 96);
      ctx.lineTo(w / 2 + 58, h / 2 - 36);
      ctx.closePath();
      ctx.fill();

      drawSpade(w / 2, h / 2 + 34, 1.35, '#13151c');
      drawSpade(160, 173, 0.34, '#faf8f2');
      drawSpade(w - 160, h - 173, 0.34, '#faf8f2');
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  function createPlayingCardBackTexture() {
    const w = 256;
    const h = 384;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#f8f5ee';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#7a0d19';
    ctx.fillRect(18, 18, w - 36, h - 36);

    ctx.strokeStyle = '#d8b45c';
    ctx.lineWidth = 4;
    ctx.strokeRect(26, 26, w - 52, h - 52);

    ctx.strokeStyle = 'rgba(216, 180, 92, 0.45)';
    ctx.lineWidth = 2;
    for (let y = 44; y < h - 44; y += 28) {
      for (let x = 44; x < w - 44; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, y - 9);
        ctx.lineTo(x + 9, y);
        ctx.lineTo(x, y + 9);
        ctx.lineTo(x - 9, y);
        ctx.closePath();
        ctx.stroke();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  function buildBlackjackCardsProp() {
    const g = new THREE.Group();
    g.name = 'blackjackCardsProp';

    const cardEdgeMat = new THREE.MeshStandardMaterial({
      color: 0xf4f0e6,
      roughness: 0.42,
      metalness: 0.04,
    });
    const backMat = new THREE.MeshStandardMaterial({
      map: createPlayingCardBackTexture(),
      roughness: 0.36,
      metalness: 0.06,
    });
    const aceMat = new THREE.MeshStandardMaterial({
      map: createPlayingCardFaceTexture('A'),
      roughness: 0.34,
      metalness: 0.04,
    });
    const jackMat = new THREE.MeshStandardMaterial({
      map: createPlayingCardFaceTexture('J'),
      roughness: 0.34,
      metalness: 0.04,
    });

    const cardW = 0.44;
    const cardH = 0.64;
    const cardT = 0.014;
    const slabGeo = new RoundedBoxGeometry(cardW, cardH, cardT, 2, 0.006);
    const faceGeo = new THREE.PlaneGeometry(cardW - 0.014, cardH - 0.014);

    function createCard(faceMat) {
      const card = new THREE.Group();
      card.add(new THREE.Mesh(slabGeo, cardEdgeMat));

      const front = new THREE.Mesh(faceGeo, faceMat);
      front.position.z = cardT * 0.5 + 0.0012;
      card.add(front);

      const back = new THREE.Mesh(faceGeo, backMat);
      back.rotation.y = Math.PI;
      back.position.z = -cardT * 0.5 - 0.0012;
      card.add(back);

      return card;
    }

    // Ace of Spades (left-back of fan) + Jack of Spades (right-front of fan) = Natural Blackjack (21)!
    // Upright in rig space so cards stand facing the viewer right at Baku's pinched thumb/hand.
    const fanGroup = new THREE.Group();
    fanGroup.position.set(0.02, 0.20, 0.08);
    fanGroup.rotation.set(-0.08, -0.18, 0.0);

    const aceCard = createCard(aceMat);
    aceCard.position.set(-0.11, 0.01, -0.012);
    aceCard.rotation.set(0.02, 0.08, 0.20);
    fanGroup.add(aceCard);

    const jackCard = createCard(jackMat);
    jackCard.position.set(0.11, -0.01, 0.014);
    jackCard.rotation.set(-0.02, -0.08, -0.18);
    fanGroup.add(jackCard);

    g.add(fanGroup);
    g.userData.uprightInWorld = true;
    return enableShadows(g);
  }

  function buildRapierSwordProp() {
    const g = new THREE.Group();
    g.name = 'rapierSwordProp';

    const goldMat = MAT.griffithGold || MAT.yoruBuckle;
    const gripMat = MAT.griffithLeather || MAT.gutsLeather;
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xe6edf6,
      roughness: 0.18,
      metalness: 0.88,
    });
    const fullerMat = MAT.griffithArmorTrim || MAT.swordCore;

    // Built along +Y (grip centered near origin), then tilted heroically across front-right-downward
    const sword = new THREE.Group();
    sword.position.set(0.02, 0.02, 0.06);
    sword.rotation.set(0.14, -0.18, -1.96);

    // Ornate golden spherical pommel & finial
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.088, 18, 14), goldMat);
    pommel.position.y = -0.34;
    sword.add(pommel);

    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.08, 12), goldMat);
    finial.rotation.x = Math.PI;
    finial.position.y = -0.44;
    sword.add(finial);

    // Wire-wrapped dark leather grip
    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.040, 0.42, 16),
      gripMat
    );
    grip.position.y = -0.09;
    sword.add(grip);

    for (let i = 0; i < 4; i++) {
      const wire = new THREE.Mesh(
        new THREE.TorusGeometry(0.046, 0.008, 8, 18),
        goldMat
      );
      wire.rotation.x = Math.PI / 2;
      wire.position.y = -0.22 + i * 0.09;
      sword.add(wire);
    }

    // Golden crossguard collar + graceful S-curved quillions
    const guardCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.064, 0.06, 16),
      goldMat
    );
    guardCollar.position.y = 0.14;
    sword.add(guardCollar);

    const quillionCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.34, 0.22, 0.02),
      new THREE.Vector3(-0.16, 0.13, 0.0),
      new THREE.Vector3(0.0, 0.14, 0.0),
      new THREE.Vector3(0.16, 0.15, 0.0),
      new THREE.Vector3(0.32, 0.05, 0.03),
    ]);
    sword.add(
      new THREE.Mesh(new THREE.TubeGeometry(quillionCurve, 24, 0.022, 10, false), goldMat)
    );

    // Swept-hilt golden knuckle bow & intertwined side guard rings cradling the gloved hand
    const knuckleBowCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 0.14, 0.06),
      new THREE.Vector3(0.02, 0.08, 0.24),
      new THREE.Vector3(0.0, -0.10, 0.28),
      new THREE.Vector3(0.0, -0.28, 0.20),
      new THREE.Vector3(0.0, -0.34, 0.04),
    ]);
    sword.add(
      new THREE.Mesh(new THREE.TubeGeometry(knuckleBowCurve, 26, 0.020, 10, false), goldMat)
    );

    for (const side of [-1, 1]) {
      const sideLoop = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.12, 0.14, 0.0),
        new THREE.Vector3(side * 0.24, 0.04, 0.14),
        new THREE.Vector3(side * 0.18, -0.14, 0.20),
        new THREE.Vector3(side * 0.04, -0.22, 0.14),
      ]);
      sword.add(
        new THREE.Mesh(new THREE.TubeGeometry(sideLoop, 20, 0.017, 8, false), goldMat)
      );

      const upperRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.11, 0.015, 10, 22),
        goldMat
      );
      upperRing.position.set(side * 0.10, 0.20, 0.07);
      upperRing.rotation.set(0.35, side * 0.65, 0.2);
      sword.add(upperRing);
    }

    // Slender, elongated diamond-section silver steel rapier blade tapering cleanly to needle tip
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.046, 0.15);
    bladeShape.lineTo(0.046, 0.15);
    bladeShape.lineTo(0.024, 1.92);
    bladeShape.lineTo(0.0, 2.34);
    bladeShape.lineTo(-0.024, 1.92);
    bladeShape.closePath();

    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    bladeGeo.translate(0, 0, -0.009);
    sword.add(new THREE.Mesh(bladeGeo, bladeMat));

    // Central dark steel fuller spine along blade
    const ridgeGeo = new THREE.BoxGeometry(0.018, 1.56, 0.036);
    const ridge = new THREE.Mesh(ridgeGeo, fullerMat);
    ridge.position.y = 0.96;
    sword.add(ridge);

    g.add(sword);
    return enableShadows(g);
  }

  function createPuppetFaceTexture() {
    const w = 128;
    const h = 128;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#f5dac5';
    ctx.fillRect(0, 0, w, h);

    // Closed serene marionette eyes
    ctx.strokeStyle = '#3a2a24';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(42, 62, 10, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(86, 62, 10, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    // Subtle tiny brows & neutral dot mouth
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(32, 48);
    ctx.lineTo(50, 49);
    ctx.moveTo(78, 49);
    ctx.lineTo(96, 48);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(59, 86);
    ctx.lineTo(69, 86);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  function buildPuppetStringsProp() {
    const g = new THREE.Group();
    g.name = 'puppetStringsProp';

    const threadMat = new THREE.MeshStandardMaterial({
      color: 0xeef4ff,
      emissive: 0x4b5c78,
      emissiveIntensity: 0.32,
      roughness: 0.25,
      metalness: 0.25,
    });
    const blazerMat = MAT.ayanokojiBlazerRed || new THREE.MeshStandardMaterial({ color: 0xb81d24, roughness: 0.65 });
    const trimMat = MAT.ayanokojiBlazerTrim || new THREE.MeshStandardMaterial({ color: 0xe6d3a7, roughness: 0.5 });
    const shirtMat = MAT.ayanokojiShirtWhite || new THREE.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.6 });
    const tieBlueMat = MAT.ayanokojiTieNavy || new THREE.MeshStandardMaterial({ color: 0x1d2b53, roughness: 0.6 });
    const skirtMat = new THREE.MeshStandardMaterial({ color: 0x4f5564, roughness: 0.72 });
    const pantsMat = MAT.ayanokojiPantsKhaki || new THREE.MeshStandardMaterial({ color: 0x625740, roughness: 0.76 });
    const skinMat = MAT.ayanokojiSkin || new THREE.MeshStandardMaterial({ color: 0xf4d7c1, roughness: 0.66 });
    const faceMat = new THREE.MeshStandardMaterial({
      map: createPuppetFaceTexture(),
      roughness: 0.62,
      metalness: 0.02,
    });

    // Exact character-upright offsets from Ayanokoji's handSocket to his 5 splayed fingertips
    const marionettes = [
      {
        tip: [-0.314, -0.139, 0.166],
        len: 0.74,
        hairHex: 0x6d5c7a,
        style: 'boy',
        tiltZ: 0.09,
        rotY: 0.14,
      },
      {
        tip: [-0.158, -0.187, 0.271],
        len: 1.32,
        hairHex: 0x9b744d,
        style: 'bob',
        tiltZ: -0.07,
        rotY: -0.10,
      },
      {
        tip: [0.022, -0.229, 0.331],
        len: 0.88,
        hairHex: 0x222028,
        style: 'long',
        tiltZ: 0.05,
        rotY: 0.06,
      },
      {
        tip: [0.204, -0.227, 0.280],
        len: 1.44,
        hairHex: 0xe0ba62,
        style: 'long',
        tiltZ: -0.08,
        rotY: -0.14,
      },
      {
        tip: [0.301, -0.312, 0.019],
        len: 1.02,
        hairHex: 0xd9dce6,
        style: 'bob',
        tiltZ: 0.08,
        rotY: -0.08,
      },
    ];

    for (const m of marionettes) {
      const [tx, ty, tz] = m.tip;

      // Tiny anchor knot right at the fingertip so thread attachment reads cleanly
      const anchorKnot = new THREE.Mesh(
        new THREE.SphereGeometry(0.013, 8, 8),
        threadMat
      );
      anchorKnot.position.set(tx, ty, tz);
      g.add(anchorKnot);

      // Fine vertical silver-white puppet thread hanging straight down from fingertip
      const thread = new THREE.Mesh(
        new THREE.CylinderGeometry(0.006, 0.006, m.len, 6),
        threadMat
      );
      thread.position.set(tx, ty - m.len * 0.5, tz);
      g.add(thread);

      // Mini stylized ANHS chibi marionette suspended cleanly at bottom of thread
      const doll = new THREE.Group();
      doll.position.set(tx, ty - m.len - 0.09, tz);
      doll.rotation.set(0.06, m.rotY, m.tiltZ);

      const hairMat = new THREE.MeshStandardMaterial({
        color: m.hairHex,
        roughness: 0.72,
        metalness: 0.04,
      });

      // Chibi head + closed-eye face plane
      const head = new THREE.Mesh(
        new RoundedBoxGeometry(0.155, 0.145, 0.145, 2, 0.045),
        skinMat
      );
      doll.add(head);

      const facePlate = new THREE.Mesh(new THREE.PlaneGeometry(0.125, 0.115), faceMat);
      facePlate.position.z = 0.074;
      doll.add(facePlate);

      // Hair crown & bangs
      const hairCap = new THREE.Mesh(
        new RoundedBoxGeometry(0.172, 0.075, 0.165, 2, 0.03),
        hairMat
      );
      hairCap.position.set(0, 0.055, -0.005);
      doll.add(hairCap);

      const hairBack = new THREE.Mesh(
        new RoundedBoxGeometry(
          0.170,
          m.style === 'long' ? 0.21 : 0.135,
          0.075,
          2,
          0.025
        ),
        hairMat
      );
      hairBack.position.set(0, m.style === 'long' ? -0.035 : 0.005, -0.052);
      doll.add(hairBack);

      for (const side of [-1, 1]) {
        const sideLock = new THREE.Mesh(
          new RoundedBoxGeometry(0.036, m.style === 'long' ? 0.18 : 0.11, 0.06, 1, 0.015),
          hairMat
        );
        sideLock.position.set(side * 0.074, m.style === 'long' ? -0.025 : 0.01, 0.032);
        doll.add(sideLock);
      }

      // Red ANHS blazer torso + shirt V + blue tie/ribbon
      const body = new THREE.Mesh(
        new RoundedBoxGeometry(0.128, 0.125, 0.088, 2, 0.025),
        blazerMat
      );
      body.position.y = -0.135;
      doll.add(body);

      const shirtV = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.095, 0.016), shirtMat);
      shirtV.position.set(0, -0.13, 0.041);
      doll.add(shirtV);

      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.072, 0.018), tieBlueMat);
      tie.position.set(0, -0.135, 0.046);
      doll.add(tie);

      const hemTrim = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.014, 0.092), trimMat);
      hemTrim.position.y = -0.194;
      doll.add(hemTrim);

      // Dangling blazer arms
      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(
          new RoundedBoxGeometry(0.042, 0.105, 0.044, 1, 0.012),
          blazerMat
        );
        arm.position.set(side * 0.082, -0.145, 0.0);
        arm.rotation.z = side * 0.16;
        doll.add(arm);
      }

      // Skirt or school trousers + dangling legs
      if (m.style === 'boy') {
        for (const side of [-1, 1]) {
          const leg = new THREE.Mesh(
            new RoundedBoxGeometry(0.048, 0.11, 0.050, 1, 0.012),
            pantsMat
          );
          leg.position.set(side * 0.032, -0.248, 0);
          leg.rotation.x = side * 0.08;
          doll.add(leg);
        }
      } else {
        const skirt = new THREE.Mesh(
          new THREE.CylinderGeometry(0.062, 0.088, 0.075, 10),
          skirtMat
        );
        skirt.position.y = -0.228;
        doll.add(skirt);

        for (const side of [-1, 1]) {
          const leg = new THREE.Mesh(
            new RoundedBoxGeometry(0.038, 0.085, 0.040, 1, 0.010),
            skinMat
          );
          leg.position.set(side * 0.028, -0.278, 0);
          leg.rotation.x = side * 0.09;
          doll.add(leg);
        }
      }

      g.add(doll);
    }

    g.userData.uprightInWorld = true;
    return enableShadows(g);
  }

  function createWhiskeyLabelTexture() {
    const w = 128;
    const h = 256;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#151518';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#b81d24';
    ctx.lineWidth = 5;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    ctx.fillStyle = '#a4161e';
    ctx.fillRect(16, 78, w - 32, 92);

    ctx.strokeStyle = '#d8c8a0';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 82, w - 40, 84);

    ctx.fillStyle = '#f4f0e8';
    ctx.font = 'bold 16px serif';
    ctx.textAlign = 'center';
    ctx.fillText('VINTAGE', w / 2, 54);

    ctx.font = 'bold 14px serif';
    ctx.fillText('NO. 19', w / 2, 118);
    ctx.font = '11px serif';
    ctx.fillText('RESERVE', w / 2, 144);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  function buildWhiskeyBottleProp() {
    const g = new THREE.Group();
    g.name = 'whiskeyBottleProp';

    // Dark tinted bottle glass with glossy highlight
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x22201b,
      roughness: 0.14,
      metalness: 0.25,
      transparent: true,
      opacity: 0.94,
    });
    const liquidMat = new THREE.MeshStandardMaterial({
      color: 0x3b1810,
      roughness: 0.28,
      metalness: 0.08,
    });
    const corkMat = new THREE.MeshStandardMaterial({
      color: 0x261c14,
      roughness: 0.72,
    });
    const foilMat = new THREE.MeshStandardMaterial({
      color: 0x161414,
      roughness: 0.34,
      metalness: 0.75,
    });
    const labelMat = new THREE.MeshStandardMaterial({
      map: createWhiskeyLabelTexture(),
      roughness: 0.52,
      metalness: 0.05,
    });

    const bottle = new THREE.Group();
    // Held upright & slightly tilted forward in Johan's calm outstretched right hand (scaled cleanly to palm)
    bottle.scale.setScalar(0.82);
    bottle.position.set(0.0, -0.32, 0.05);
    bottle.rotation.set(0.06, -0.18, -0.05);

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.165, 0.68, 20),
      glassMat
    );
    body.position.y = 0.34;
    bottle.add(body);

    const shoulder = new THREE.Mesh(
      new THREE.CylinderGeometry(0.066, 0.15, 0.14, 20),
      glassMat
    );
    shoulder.position.y = 0.75;
    bottle.add(shoulder);

    const liquid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.154, 0.54, 18),
      liquidMat
    );
    liquid.position.y = 0.28;
    bottle.add(liquid);

    const label = new THREE.Mesh(
      new THREE.CylinderGeometry(0.158, 0.162, 0.38, 20, 1, true, -1.6, 3.2),
      labelMat
    );
    label.position.y = 0.35;
    bottle.add(label);

    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.060, 0.066, 0.24, 16),
      glassMat
    );
    neck.position.y = 0.94;
    bottle.add(neck);

    const foil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.064, 0.064, 0.14, 16),
      foilMat
    );
    foil.position.y = 0.99;
    bottle.add(foil);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.07, 16),
      corkMat
    );
    cap.position.y = 1.09;
    bottle.add(cap);

    g.add(bottle);
    g.userData.uprightInWorld = true;
    return enableShadows(g);
  }

  function buildHeadphonesProp() {
    const g = new THREE.Group();
    g.name = 'headphonesProp';

    const bandMat = new THREE.MeshStandardMaterial({
      color: 0x161a24,
      roughness: 0.42,
      metalness: 0.55,
    });
    const cupMat = new THREE.MeshStandardMaterial({
      color: 0x2050b0,
      roughness: 0.24,
      metalness: 0.65,
    });
    const padMat = new THREE.MeshStandardMaterial({
      color: 0x121318,
      roughness: 0.85,
      metalness: 0.08,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xdce4f0,
      roughness: 0.30,
      metalness: 0.72,
    });

    // Hanging loosely around Miku's neck (below chin & resting over collar/chest, clear of torso & cardigan)
    const cans = new THREE.Group();
    cans.position.set(0, -0.54, 0.04);

    const headbandCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.30, -0.10, 0.46),
      new THREE.Vector3(-0.41, -0.03, 0.08),
      new THREE.Vector3(-0.32, 0.04, -0.32),
      new THREE.Vector3(0.0, 0.06, -0.46),
      new THREE.Vector3(0.32, 0.04, -0.32),
      new THREE.Vector3(0.41, -0.03, 0.08),
      new THREE.Vector3(0.30, -0.10, 0.46),
    ]);
    cans.add(
      new THREE.Mesh(new THREE.TubeGeometry(headbandCurve, 32, 0.042, 12, false), bandMat)
    );

    for (const side of [-1, 1]) {
      const earGroup = new THREE.Group();
      // Cups rest over front collar/chest under the chin
      earGroup.position.set(side * 0.28, -0.15, 0.52);
      earGroup.rotation.set(0.38, side * 0.46, side * 0.14);

      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 0.12, 24),
        cupMat
      );
      cup.rotation.z = Math.PI / 2;
      earGroup.add(cup);

      const outerCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.14, 0.04, 20),
        bandMat
      );
      outerCap.rotation.z = Math.PI / 2;
      outerCap.position.x = side * 0.07;
      earGroup.add(outerCap);

      const triAccent = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 0.02, 3),
        accentMat
      );
      triAccent.rotation.z = Math.PI / 2;
      triAccent.position.x = side * 0.088;
      earGroup.add(triAccent);

      const pad = new THREE.Mesh(
        new THREE.TorusGeometry(0.12, 0.052, 12, 24),
        padMat
      );
      pad.rotation.y = Math.PI / 2;
      pad.position.x = -side * 0.06;
      earGroup.add(pad);

      const innerMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 0.04, 18),
        padMat
      );
      innerMesh.rotation.z = Math.PI / 2;
      innerMesh.position.x = -side * 0.045;
      earGroup.add(innerMesh);

      cans.add(earGroup);
    }

    g.add(cans);
    return enableShadows(g);
  }

  function createCamoCapTexture() {
    const w = 256;
    const h = 256;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#4c4f46';
    ctx.fillRect(0, 0, w, h);

    // Deterministic grey-olive tactical camouflage blotches
    const shapes = [
      ['#363832', 40, 38, 44, 24, 0.3],
      ['#363832', 168, 60, 52, 28, -0.4],
      ['#363832', 95, 165, 56, 30, 0.5],
      ['#363832', 214, 196, 46, 26, -0.2],
      ['#63665b', 110, 48, 38, 20, -0.2],
      ['#63665b', 34, 134, 48, 24, 0.4],
      ['#63665b', 186, 132, 42, 22, 0.25],
      ['#63665b', 120, 226, 46, 20, -0.35],
      ['#262823', 142, 102, 34, 18, 0.6],
      ['#262823', 64, 208, 36, 18, -0.5],
      ['#262823', 222, 32, 30, 16, 0.2],
      ['#262823', 18, 80, 28, 16, -0.3],
    ];
    for (const [color, x, y, rx, ry, rot] of shapes) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Fine canvas weave lines
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
    ctx.lineWidth = 1;
    for (let y = 0; y < h; y += 6) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.needsUpdate = true;
    return tex;
  }

  function createToshiCapBadgeTexture() {
    const w = 128;
    const h = 128;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#24272b';
    ctx.fillRect(0, 0, w, h);

    // Outer light grey circular emblem ring
    ctx.strokeStyle = '#dde1e6';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(64, 64, 48, 0, Math.PI * 2);
    ctx.stroke();

    // Bold inner white crescent / orb crest (referencing Toshi's cap badge)
    ctx.fillStyle = '#e8ecf0';
    ctx.beginPath();
    ctx.arc(64, 60, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#24272b';
    ctx.beginPath();
    ctx.arc(64, 52, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillRect(58, 72, 12, 24);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  function buildToshiCapProp() {
    const g = new THREE.Group();
    g.name = 'toshiCapProp';

    const camoMat = new THREE.MeshStandardMaterial({
      map: createCamoCapTexture(),
      roughness: 0.82,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x26282b,
      roughness: 0.78,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const badgeMat = new THREE.MeshStandardMaterial({
      map: createToshiCapBadgeTexture(),
      roughness: 0.45,
      metalness: 0.12,
    });

    // Structured 6-panel baseball cap crown — ordered BOTTOM -> TOP so LatheGeometry normals face OUTWARD!
    const capPts = [
      new THREE.Vector2(0.615, 0.0),
      new THREE.Vector2(0.610, 0.12),
      new THREE.Vector2(0.585, 0.26),
      new THREE.Vector2(0.490, 0.39),
      new THREE.Vector2(0.300, 0.46),
      new THREE.Vector2(0.001, 0.475),
    ];
    const crownGeo = new THREE.LatheGeometry(capPts, 48);
    crownGeo.scale(1.03, 1.0, 1.05);
    g.add(new THREE.Mesh(crownGeo, camoMat));

    // Inner dark sweatband rim flush against the bottom edge of the solid crown
    const rimMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.612, 0.015, 10, 48),
      trimMat
    );
    rimMesh.rotation.x = Math.PI / 2;
    rimMesh.position.y = 0.004;
    rimMesh.scale.set(1.03, 1.05, 1.0);
    g.add(rimMesh);

    // Top crown button
    const topBtn = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 12, 10),
      trimMat
    );
    topBtn.scale.set(1.0, 0.55, 1.0);
    topBtn.position.set(0, 0.478, 0);
    g.add(topBtn);

    // Curved front visor/brim shielding forehead cleanly without obstructing eyes
    const brimShape = new THREE.Shape();
    brimShape.moveTo(-0.49, 0.0);
    brimShape.quadraticCurveTo(-0.46, 0.46, 0.0, 0.54);
    brimShape.quadraticCurveTo(0.46, 0.46, 0.49, 0.0);
    brimShape.quadraticCurveTo(0.0, 0.10, -0.49, 0.0);
    brimShape.closePath();

    const brimGeo = new THREE.ExtrudeGeometry(brimShape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
      curveSegments: 20,
    });
    brimGeo.rotateX(Math.PI / 2 + 0.14);
    const bp = brimGeo.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      const bx = bp.getX(i);
      const bz = bp.getZ(i);
      // Slight gentle downward side curve on the baseball cap peak
      const curveDown = -bx * bx * 0.24 - Math.max(0, bz) * 0.05;
      bp.setY(i, bp.getY(i) + curveDown);
    }
    brimGeo.computeVertexNormals();
    const brim = new THREE.Mesh(brimGeo, camoMat);
    brim.position.set(0, 0.022, 0.49);
    g.add(brim);

    // Circular front emblem badge centered flush on exterior front panel above visor
    const badgeRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.148, 0.024, 24),
      trimMat
    );
    badgeRing.rotation.x = Math.PI / 2 - 0.22;
    badgeRing.position.set(0, 0.215, 0.618);
    g.add(badgeRing);

    const badgeFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.132, 24),
      badgeMat
    );
    badgeFace.rotation.x = -0.22;
    badgeFace.position.set(0, 0.220, 0.631);
    g.add(badgeFace);

    // Rear snapback strap
    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.065, 0.04),
      trimMat
    );
    strap.position.set(0, 0.055, -0.645);
    g.add(strap);

    const currentState = getState();
    const hairMeta = CHARACTER_PARTS.hair[currentState.hair] || CHARACTER_PARTS.hair.toshi;
    g.position.set(0, 0.21 + (hairMeta.hatLiftY || 0), -0.02);
    g.rotation.x = -0.05 + (hairMeta.hatExtraTilt || 0);

    return enableShadows(g);
  }

  function createWoodGrainTexture() {
    const w = 128;
    const h = 128;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#5c311a';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(34, 16, 8, 0.38)';
    ctx.lineWidth = 3;
    for (let y = 6; y < h; y += 11) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.35, y - 3, w * 0.65, y + 3, w, y);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  function buildAssaultRifleProp() {
    const g = new THREE.Group();
    g.name = 'assaultRifleProp';

    const gunmetalMat = new THREE.MeshStandardMaterial({
      color: 0x22262c,
      roughness: 0.34,
      metalness: 0.78,
    });
    const darkSteelMat = new THREE.MeshStandardMaterial({
      color: 0x15181c,
      roughness: 0.42,
      metalness: 0.68,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      map: createWoodGrainTexture(),
      roughness: 0.62,
      metalness: 0.05,
    });

    // Built pointing along +X (barrel toward character-left / viewer-right) and rotated slightly diagonally across chest
    const rifle = new THREE.Group();
    rifle.scale.setScalar(1.18);
    rifle.position.set(0.285, 0.15, 0.085);
    rifle.rotation.set(0.04, 0.018, -0.275);

    // Main stamped receiver body
    const receiver = new THREE.Mesh(
      new RoundedBoxGeometry(0.68, 0.16, 0.10, 2, 0.02),
      gunmetalMat
    );
    receiver.position.set(0.0, 0.0, 0.0);
    rifle.add(receiver);

    // Ribbed dust cover top
    const dustCover = new THREE.Mesh(
      new RoundedBoxGeometry(0.62, 0.065, 0.088, 2, 0.02),
      darkSteelMat
    );
    dustCover.position.set(-0.01, 0.095, 0.0);
    rifle.add(dustCover);

    // Charging handle knob (right side facing slightly forward/out)
    const chargingKnob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.055, 8),
      gunmetalMat
    );
    chargingKnob.rotation.x = Math.PI / 2;
    chargingKnob.position.set(0.12, 0.04, 0.07);
    rifle.add(chargingKnob);

    // Wooden AK buttstock angling subtly down-left
    const stockShape = new THREE.Shape();
    stockShape.moveTo(-0.34, 0.06);
    stockShape.lineTo(-0.92, -0.05);
    stockShape.lineTo(-0.92, -0.27);
    stockShape.lineTo(-0.34, -0.08);
    stockShape.closePath();
    const stockGeo = new THREE.ExtrudeGeometry(stockShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.010,
      bevelSegments: 2,
    });
    stockGeo.translate(0, 0, -0.04);
    rifle.add(new THREE.Mesh(stockGeo, woodMat));

    const buttPlate = new THREE.Mesh(
      new RoundedBoxGeometry(0.036, 0.24, 0.092, 1, 0.01),
      darkSteelMat
    );
    buttPlate.position.set(-0.93, -0.16, 0.0);
    rifle.add(buttPlate);

    // Textured wood pistol grip
    const grip = new THREE.Mesh(
      new RoundedBoxGeometry(0.10, 0.26, 0.076, 2, 0.018),
      woodMat
    );
    grip.position.set(-0.20, -0.18, 0.0);
    grip.rotation.z = -0.28;
    rifle.add(grip);

    // Trigger guard & trigger
    const trigGuard = new THREE.Mesh(
      new THREE.TorusGeometry(0.055, 0.010, 8, 16, Math.PI),
      darkSteelMat
    );
    trigGuard.rotation.z = Math.PI;
    trigGuard.position.set(-0.07, -0.08, 0.0);
    rifle.add(trigGuard);

    // Curved banana magazine
    const magCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.14, -0.06, 0),
      new THREE.Vector3(0.19, -0.25, 0),
      new THREE.Vector3(0.28, -0.43, 0),
      new THREE.Vector3(0.41, -0.56, 0),
    ]);
    const magShape = new THREE.Shape();
    magShape.moveTo(-0.042, -0.078);
    magShape.lineTo(0.042, -0.078);
    magShape.lineTo(0.042, 0.078);
    magShape.lineTo(-0.042, 0.078);
    magShape.closePath();
    const magGeo = new THREE.ExtrudeGeometry(magShape, {
      steps: 14,
      bevelEnabled: false,
      extrudePath: magCurve,
    });
    rifle.add(new THREE.Mesh(magGeo, darkSteelMat));

    // Wooden lower + upper forend / handguard
    const handguardLower = new THREE.Mesh(
      new RoundedBoxGeometry(0.44, 0.085, 0.092, 2, 0.022),
      woodMat
    );
    handguardLower.position.set(0.56, -0.005, 0.0);
    rifle.add(handguardLower);

    const handguardUpper = new THREE.Mesh(
      new RoundedBoxGeometry(0.38, 0.065, 0.082, 2, 0.020),
      woodMat
    );
    handguardUpper.position.set(0.53, 0.065, 0.0);
    rifle.add(handguardUpper);

    // Barrel + upper gas tube
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.026, 0.94, 14),
      darkSteelMat
    );
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(0.80, 0.02, 0.0);
    rifle.add(barrel);

    const gasTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.56, 12),
      gunmetalMat
    );
    gasTube.rotation.z = Math.PI / 2;
    gasTube.position.set(0.62, 0.068, 0.0);
    rifle.add(gasTube);

    const gasBlock = new THREE.Mesh(
      new RoundedBoxGeometry(0.07, 0.09, 0.06, 1, 0.01),
      darkSteelMat
    );
    gasBlock.position.set(0.88, 0.05, 0.0);
    rifle.add(gasBlock);

    // Front sight post + slant muzzle brake
    const frontSight = new THREE.Mesh(
      new RoundedBoxGeometry(0.045, 0.12, 0.042, 1, 0.01),
      darkSteelMat
    );
    frontSight.position.set(1.16, 0.065, 0.0);
    rifle.add(frontSight);

    const muzzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.025, 0.10, 12),
      gunmetalMat
    );
    muzzle.rotation.z = Math.PI / 2;
    muzzle.position.set(1.30, 0.02, 0.0);
    rifle.add(muzzle);

    // Rear tangent sight leaf
    const rearSight = new THREE.Mesh(
      new RoundedBoxGeometry(0.09, 0.045, 0.06, 1, 0.01),
      darkSteelMat
    );
    rearSight.position.set(0.32, 0.115, 0.0);
    rifle.add(rearSight);

    g.add(rifle);
    return enableShadows(g);
  }

  function buildCompactPistolProp() {
    const g = new THREE.Group();
    g.name = 'compactPistolProp';

    const slideMat = new THREE.MeshStandardMaterial({
      color: 0x22262e,
      roughness: 0.34,
      metalness: 0.72,
    });
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x16181d,
      roughness: 0.48,
      metalness: 0.42,
    });
    const boreMat = new THREE.MeshStandardMaterial({
      color: 0x090a0d,
      roughness: 0.72,
      metalness: 0.25,
    });
    const gripMat = new THREE.MeshStandardMaterial({
      color: 0x1c1e24,
      roughness: 0.76,
      metalness: 0.14,
    });

    // Centered so the pistol grip sits snugly at (0,0,0) inside Anna's clasped hands,
    // pointing forward (+Z) and angled slightly viewer-right (+X) cleanly above her fists.
    const gun = new THREE.Group();
    gun.position.set(0.02, 0.08, 0.06);
    gun.rotation.set(-0.08, 0.22, -0.04);

    // Upper machined slide
    const slide = new THREE.Mesh(
      new RoundedBoxGeometry(0.115, 0.125, 0.56, 2, 0.018),
      slideMat
    );
    slide.position.set(0, 0.12, 0.13);
    gun.add(slide);

    // Lower receiver / dust cover rail
    const frame = new THREE.Mesh(
      new RoundedBoxGeometry(0.105, 0.075, 0.46, 2, 0.014),
      frameMat
    );
    frame.position.set(0, 0.035, 0.09);
    gun.add(frame);

    // Dark recessed barrel muzzle bore & iron sights
    const muzzleRim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.055, 14),
      slideMat
    );
    muzzleRim.rotation.x = Math.PI / 2;
    muzzleRim.position.set(0, 0.125, 0.415);
    gun.add(muzzleRim);

    const muzzleHole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.03, 12),
      boreMat
    );
    muzzleHole.rotation.x = Math.PI / 2;
    muzzleHole.position.set(0, 0.125, 0.435);
    gun.add(muzzleHole);

    const frontSight = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.026, 0.034),
      frameMat
    );
    frontSight.position.set(0, 0.192, 0.37);
    gun.add(frontSight);

    const rearSight = new THREE.Mesh(
      new THREE.BoxGeometry(0.056, 0.026, 0.032),
      frameMat
    );
    rearSight.position.set(0, 0.192, -0.10);
    gun.add(rearSight);

    // Angled pistol grip extending downward right inside clenched hands
    const grip = new THREE.Mesh(
      new RoundedBoxGeometry(0.096, 0.31, 0.155, 2, 0.020),
      gripMat
    );
    grip.position.set(0, -0.10, -0.045);
    grip.rotation.x = -0.24;
    gun.add(grip);

    const magPlate = new THREE.Mesh(
      new RoundedBoxGeometry(0.102, 0.028, 0.165, 1, 0.008),
      frameMat
    );
    magPlate.position.set(0, -0.25, -0.082);
    magPlate.rotation.x = -0.24;
    gun.add(magPlate);

    // Trigger guard & curved trigger
    const guard = new THREE.Mesh(
      new THREE.TorusGeometry(0.052, 0.011, 8, 16, Math.PI * 1.15),
      frameMat
    );
    guard.rotation.y = Math.PI / 2;
    guard.rotation.z = Math.PI * 0.92;
    guard.position.set(0, -0.012, 0.095);
    gun.add(guard);

    const trigger = new THREE.Mesh(
      new RoundedBoxGeometry(0.016, 0.052, 0.020, 1, 0.005),
      slideMat
    );
    trigger.position.set(0, -0.01, 0.082);
    trigger.rotation.x = 0.30;
    gun.add(trigger);

    g.add(gun);
    return enableShadows(g);
  }

  function createAppleSkinTexture() {
    const w = 128;
    const h = 128;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#ab1518');
    grad.addColorStop(0.28, '#cf1e22');
    grad.addColorStop(0.72, '#bf191c');
    grad.addColorStop(1.0, '#8d1115');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle organic red-apple vertical speckles & warm highlight flecks
    for (let i = 0; i < 64; i++) {
      const x = (i * 29) % w;
      const y = ((i * 47) % (h - 24)) + 12;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 195, 130, 0.20)' : 'rgba(255, 120, 110, 0.14)';
      ctx.beginPath();
      ctx.ellipse(x, y, 2.2, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  function buildRedAppleProp() {
    const g = new THREE.Group();
    g.name = 'redAppleProp';

    const appleMat = new THREE.MeshStandardMaterial({
      map: createAppleSkinTexture(),
      roughness: 0.24,
      metalness: 0.04,
    });
    const stemMat = new THREE.MeshStandardMaterial({
      color: 0x4c301c,
      roughness: 0.85,
      metalness: 0.02,
    });
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x4f7f2f,
      roughness: 0.62,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });

    // Natural sculpted apple profile resting cleanly on y = 0 (center of flat palm!)
    const pts = [
      new THREE.Vector2(0.001, 0.028),
      new THREE.Vector2(0.075, 0.002),
      new THREE.Vector2(0.155, 0.028),
      new THREE.Vector2(0.208, 0.108),
      new THREE.Vector2(0.222, 0.205),
      new THREE.Vector2(0.208, 0.302),
      new THREE.Vector2(0.148, 0.368),
      new THREE.Vector2(0.075, 0.378),
      new THREE.Vector2(0.001, 0.338),
    ];
    const appleGeo = new THREE.LatheGeometry(pts, 32);
    // Subtle natural organic apple rib lobes
    const pos = appleGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const ang = Math.atan2(z, x);
      const lobe = 1 + 0.032 * Math.cos(ang * 5);
      pos.setXYZ(i, x * lobe, y, z * lobe);
    }
    appleGeo.computeVertexNormals();

    const appleMesh = new THREE.Mesh(appleGeo, appleMat);
    g.add(appleMesh);

    // Curved woody stem rising cleanly from top crater
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.332, 0),
      new THREE.Vector3(0.008, 0.395, 0.005),
      new THREE.Vector3(0.032, 0.448, -0.008),
    ]);
    const stemGeo = new THREE.TubeGeometry(stemCurve, 8, 0.015, 8, false);
    g.add(new THREE.Mesh(stemGeo, stemMat));

    // Small crisp leaf tucked gently beside stem
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.quadraticCurveTo(0.045, 0.045, 0.10, 0.02);
    leafShape.quadraticCurveTo(0.055, -0.025, 0, 0);
    const leafGeo = new THREE.ShapeGeometry(leafShape, 8);
    const leafMesh = new THREE.Mesh(leafGeo, leafMat);
    leafMesh.position.set(0.014, 0.388, 0.004);
    leafMesh.rotation.set(-0.35, 0.45, 0.28);
    g.add(leafMesh);

    // Slight organic scale & upright orientation so apple base rests flat on Light's upward-facing palm
    g.scale.setScalar(0.92);
    g.userData.uprightInWorld = true;
    return enableShadows(g);
  }

  function createLakeToyaWoodTexture() {
    const w = 128;
    const h = 512;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    const baseGrad = ctx.createLinearGradient(0, 0, w, 0);
    baseGrad.addColorStop(0.0, '#5a3a28');
    baseGrad.addColorStop(0.35, '#82563c');
    baseGrad.addColorStop(0.68, '#6f4832');
    baseGrad.addColorStop(1.0, '#4c3020');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // Warm longitudinal wood grain lines
    for (let i = 0; i < 48; i++) {
      const gx = (i * 17) % w;
      ctx.strokeStyle =
        i % 3 === 0 ? 'rgba(42, 22, 12, 0.34)' : 'rgba(176, 126, 92, 0.16)';
      ctx.lineWidth = 1.2 + (i % 3) * 0.8;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.bezierCurveTo(
        gx + Math.sin(i) * 8,
        h * 0.33,
        gx - Math.cos(i * 1.4) * 9,
        h * 0.66,
        gx + Math.sin(i * 0.7) * 5,
        h
      );
      ctx.stroke();
    }

    // Subtle dark-ink carved kanji strokes ("洞爺湖") near lower-middle grip area
    ctx.strokeStyle = 'rgba(28, 16, 10, 0.82)';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const cy = 378 + k * 34;
      ctx.beginPath();
      ctx.moveTo(46, cy - 8);
      ctx.lineTo(82, cy - 8);
      ctx.moveTo(64, cy - 12);
      ctx.lineTo(64, cy + 12);
      ctx.moveTo(48, cy + 6);
      ctx.lineTo(80, cy + 4);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  function buildLakeToyaProp() {
    const g = new THREE.Group();
    g.name = 'lakeToyaProp';

    const woodMat = new THREE.MeshStandardMaterial({
      map: createLakeToyaWoodTexture(),
      roughness: 0.64,
      metalness: 0.04,
    });
    const darkWoodMat = new THREE.MeshStandardMaterial({
      color: 0x3b2519,
      roughness: 0.72,
      metalness: 0.04,
    });

    // Centered at Gintoki's raised right hand gripping the tsuka; swept diagonally up & back behind head
    const sword = new THREE.Group();
    sword.position.set(0.02, -0.02, -0.06);
    sword.rotation.set(-0.52, -0.06, -0.52);

    // Slightly curved wooden bokutō blade along +Y
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const y = -0.34 + t * 3.85;
      const curveX = -Math.pow(t, 1.9) * 0.24;
      pts.push(new THREE.Vector3(curveX, y, 0));
    }
    const bladeCurve = new THREE.CatmullRomCurve3(pts);

    // Oval flattened sword cross-section tube
    const bladeGeo = new THREE.TubeGeometry(bladeCurve, 28, 0.068, 12, false);
    const pos = bladeGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = Math.max(0, Math.min(1, (y + 0.34) / 3.85));
      const cPt = bladeCurve.getPoint(t);
      const dx = pos.getX(i) - cPt.x;
      const dy = pos.getY(i) - cPt.y;
      const dz = pos.getZ(i) - cPt.z;
      const taper = t > 0.88 ? 1 - (t - 0.88) / 0.14 : 1.0 - t * 0.18;
      pos.setXYZ(
        i,
        cPt.x + dx * 0.92 * Math.max(0.18, taper),
        cPt.y + dy * Math.max(0.4, taper),
        cPt.z + dz * 0.52 * Math.max(0.18, taper)
      );
    }
    bladeGeo.computeVertexNormals();
    sword.add(new THREE.Mesh(bladeGeo, woodMat));

    // Subtle carved collar / handle separator ring
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.066, 0.062, 0.075, 14),
      darkWoodMat
    );
    collar.scale.set(1.05, 1.0, 0.65);
    collar.position.set(-0.02, 0.42, 0);
    sword.add(collar);

    // Carved pommel cap
    const pommel = new THREE.Mesh(
      new THREE.SphereGeometry(0.062, 12, 10),
      darkWoodMat
    );
    pommel.scale.set(1.0, 0.72, 0.62);
    pommel.position.set(0.0, -0.35, 0);
    sword.add(pommel);

    g.add(sword);
    g.userData.uprightInWorld = true;
    return enableShadows(g);
  }

  function buildAngelWingsProp() {
    const g = new THREE.Group();
    g.name = 'angelWingsProp';

    const outerFeatherMat = new THREE.MeshStandardMaterial({
      color: 0xf4f2ea,
      roughness: 0.72,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const innerFeatherMat = new THREE.MeshStandardMaterial({
      color: 0xe3dfd4,
      roughness: 0.78,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const ridgeFeatherMat = new THREE.MeshStandardMaterial({
      color: 0xfaf8f2,
      roughness: 0.68,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });

    function createFeatherGeo(len, width, curveBend) {
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.quadraticCurveTo(width * 0.62, -len * 0.25, width * 0.46, -len * 0.72);
      shape.quadraticCurveTo(width * 0.24, -len * 0.96, curveBend, -len);
      shape.quadraticCurveTo(-width * 0.22, -len * 0.94, -width * 0.46, -len * 0.68);
      shape.quadraticCurveTo(-width * 0.60, -len * 0.24, 0, 0);
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.036,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.010,
        bevelSegments: 2,
      });
      geo.translate(0, 0, -0.018);
      return geo;
    }

    // Build graceful sweeping white feathered wings arching high behind shoulders and cascading wide & low
    for (const side of [-1, 1]) {
      const wing = new THREE.Group();
      wing.position.set(side * 0.26, 0.20, -0.02);

      // Sculpted upper arched wing leading bone/arch curve
      const archCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.08, 0.02),
        new THREE.Vector3(side * 0.78, 0.88, -0.10),
        new THREE.Vector3(side * 1.48, 0.56, -0.22),
        new THREE.Vector3(side * 1.88, -0.32, -0.26),
        new THREE.Vector3(side * 1.72, -1.24, -0.18),
      ]);
      const archTube = new THREE.Mesh(
        new THREE.TubeGeometry(archCurve, 26, 0.13, 10, false),
        ridgeFeatherMat
      );
      wing.add(archTube);

      // Primary long cascading outer flight feathers (sweeping gracefully downward toward floor, clearing y = 0!)
      const primarySpecs = [
        [0.14, 0.86, 0.16, 0.20, -0.18],
        [0.24, 1.08, 0.18, 0.26, -0.22],
        [0.34, 1.32, 0.20, 0.30, -0.26],
        [0.44, 1.54, 0.22, 0.30, -0.28],
        [0.54, 1.66, 0.22, 0.24, -0.26],
        [0.64, 1.58, 0.22, 0.16, -0.20],
        [0.74, 1.42, 0.22, 0.08, -0.12],
        [0.84, 1.24, 0.20, 0.02, -0.06],
        [0.94, 1.04, 0.18, -0.05, 0.0],
      ];
      for (let i = 0; i < primarySpecs.length; i++) {
        const [t, len, w, rz, ry] = primarySpecs[i];
        const pt = archCurve.getPoint(t);
        const fGeo = createFeatherGeo(len, w, side * -0.05);
        const mesh = new THREE.Mesh(
          fGeo,
          i % 2 === 0 ? outerFeatherMat : innerFeatherMat
        );
        mesh.position.set(pt.x, pt.y + 0.06, pt.z - (i % 2) * 0.03);
        mesh.rotation.set(0.06 + i * 0.012, side * ry, side * rz);
        wing.add(mesh);
      }

      // Secondary upper plush covert feather layer for dense natural fullness
      for (let i = 0; i < 8; i++) {
        const t = 0.08 + i * 0.10;
        const pt = archCurve.getPoint(t);
        const fGeo = createFeatherGeo(0.76 - Math.abs(i - 3) * 0.06, 0.21, 0);
        const mesh = new THREE.Mesh(fGeo, ridgeFeatherMat);
        mesh.position.set(pt.x, pt.y + 0.10, pt.z + 0.075);
        mesh.rotation.set(0.08, side * -0.10, side * (0.28 - i * 0.05));
        wing.add(mesh);
      }

      // Inner shoulder crown feather tufts bridging cleanly onto back
      for (let i = 0; i < 4; i++) {
        const pt = archCurve.getPoint(0.05 + i * 0.06);
        const fGeo = createFeatherGeo(0.50, 0.18, side * 0.03);
        const mesh = new THREE.Mesh(fGeo, outerFeatherMat);
        mesh.position.set(pt.x, pt.y + 0.06, pt.z - 0.05);
        mesh.rotation.set(-0.08, side * 0.12, side * (0.48 - i * 0.10));
        wing.add(mesh);
      }

      g.add(wing);
    }

    return enableShadows(g);
  }

  function buildGbePistolProp() {
    const g = new THREE.Group();
    g.name = 'gbePistolProp';

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x26282c,
      roughness: 0.42,
      metalness: 0.62,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x16171a,
      roughness: 0.48,
      metalness: 0.56,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0x5c2020,
      emissive: 0x8a1c1c,
      emissiveIntensity: 0.72,
      roughness: 0.34,
      metalness: 0.25,
    });
    const gripMat = new THREE.MeshStandardMaterial({
      color: 0x2e2a28,
      roughness: 0.78,
      metalness: 0.14,
    });

    // Held straight downward beside Killy's right thigh matching exact BLAME! reference silhouette
    const gun = new THREE.Group();
    gun.position.set(0.0, -0.02, 0.04);
    gun.rotation.set(Math.PI / 2, 0.0, 0.0);

    // Brutalist boxy rectangular upper emitter slab
    const body = new THREE.Mesh(
      new RoundedBoxGeometry(0.16, 0.22, 0.88, 2, 0.02),
      bodyMat
    );
    body.position.set(0, 0.08, 0.28);
    gun.add(body);

    // Heavy stepped side shroud armor fins
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(
        new RoundedBoxGeometry(0.036, 0.17, 0.72, 1, 0.01),
        darkMetalMat
      );
      fin.position.set(side * 0.088, 0.08, 0.28);
      gun.add(fin);

      // Vertical recessed cooling vent ribs
      for (const rz of [0.06, 0.18, 0.30, 0.42, 0.54]) {
        const rib = new THREE.Mesh(
          new THREE.BoxGeometry(0.018, 0.12, 0.034),
          gripMat
        );
        rib.position.set(side * 0.106, 0.08, rz);
        gun.add(rib);
      }
    }

    // Subtle crimson-red recessed energy channel along top & front muzzle slit
    const topSlit = new THREE.Mesh(
      new THREE.BoxGeometry(0.044, 0.026, 0.62),
      accentMat
    );
    topSlit.position.set(0, 0.192, 0.32);
    gun.add(topSlit);

    const muzzlePlate = new THREE.Mesh(
      new RoundedBoxGeometry(0.14, 0.19, 0.06, 1, 0.01),
      darkMetalMat
    );
    muzzlePlate.position.set(0, 0.08, 0.73);
    gun.add(muzzlePlate);

    const muzzleCore = new THREE.Mesh(
      new THREE.BoxGeometry(0.056, 0.088, 0.03),
      accentMat
    );
    muzzleCore.position.set(0, 0.08, 0.758);
    gun.add(muzzleCore);

    // Blocky heavy grip extending inside gloved fist
    const grip = new THREE.Mesh(
      new RoundedBoxGeometry(0.13, 0.34, 0.18, 2, 0.02),
      gripMat
    );
    grip.position.set(0, -0.10, -0.02);
    grip.rotation.x = -0.14;
    gun.add(grip);

    g.add(gun);
    return enableShadows(g);
  }

  function buildAkiKatanaProp() {
    const g = new THREE.Group();
    g.name = 'prop_aki_katana';

    // Crisp diamond-wrapped tsuka-ito texture (black cloth over pale rayskin)
    const wrapCanvas = document.createElement('canvas');
    wrapCanvas.width = 128;
    wrapCanvas.height = 512;
    const wctx = wrapCanvas.getContext('2d');
    wctx.fillStyle = '#e7e8ec';
    wctx.fillRect(0, 0, 128, 512);
    wctx.fillStyle = '#15181f';
    const step = 46;
    for (let y = -step; y < 560; y += step) {
      wctx.beginPath();
      wctx.moveTo(0, y);
      wctx.lineTo(128, y + step * 0.52);
      wctx.lineTo(128, y + step * 0.86);
      wctx.lineTo(0, y + step * 0.34);
      wctx.closePath();
      wctx.fill();

      wctx.beginPath();
      wctx.moveTo(128, y);
      wctx.lineTo(0, y + step * 0.52);
      wctx.lineTo(0, y + step * 0.86);
      wctx.lineTo(128, y + step * 0.34);
      wctx.closePath();
      wctx.fill();
    }
    const wrapTex = new THREE.CanvasTexture(wrapCanvas);
    wrapTex.colorSpace = THREE.SRGBColorSpace;
    wrapTex.wrapS = THREE.RepeatWrapping;
    wrapTex.wrapT = THREE.RepeatWrapping;

    const hiltMat = new THREE.MeshStandardMaterial({
      map: wrapTex,
      roughness: 0.72,
      metalness: 0.08,
    });
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0xc2c8d2,
      roughness: 0.28,
      metalness: 0.82,
    });
    const tsubaMat = new THREE.MeshStandardMaterial({
      color: 0x1e232c,
      roughness: 0.42,
      metalness: 0.68,
    });
    const sayaMat = new THREE.MeshStandardMaterial({
      color: 0x12151a,
      roughness: 0.24,
      metalness: 0.32,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xb69553,
      roughness: 0.32,
      metalness: 0.78,
    });
    const cordMat = new THREE.MeshStandardMaterial({
      color: 0x6f4328,
      roughness: 0.78,
      metalness: 0.04,
    });

    const katana = new THREE.Group();

    // Tsuka (oval wrapped handle rising above Aki's right shoulder)
    const tsuka = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.072, 1.02, 18),
      hiltMat
    );
    tsuka.scale.set(0.84, 1.0, 1.24);
    tsuka.position.set(0, 0.90, 0);
    katana.add(tsuka);

    // Metallic silver kashira pommel cap
    const kashira = new THREE.Mesh(
      new RoundedBoxGeometry(0.132, 0.145, 0.184, 2, 0.025),
      metalMat
    );
    kashira.position.set(0, 1.44, 0);
    katana.add(kashira);

    const kashiraRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.072, 0.012, 8, 18),
      tsubaMat
    );
    kashiraRing.rotation.x = Math.PI / 2;
    kashiraRing.scale.set(0.86, 1.26, 1.0);
    kashiraRing.position.set(0, 1.36, 0);
    katana.add(kashiraRing);

    // Subtle fuchi collar above guard
    const fuchi = new THREE.Mesh(
      new THREE.CylinderGeometry(0.076, 0.078, 0.09, 18),
      tsubaMat
    );
    fuchi.scale.set(0.86, 1.0, 1.26);
    fuchi.position.set(0, 0.36, 0);
    katana.add(fuchi);

    // Classic circular iron tsuba guard
    const tsuba = new THREE.Mesh(
      new THREE.CylinderGeometry(0.245, 0.245, 0.044, 28),
      tsubaMat
    );
    tsuba.scale.set(1.0, 1.0, 0.88);
    tsuba.position.set(0, 0.30, 0);
    katana.add(tsuba);

    const tsubaRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.242, 0.014, 10, 28),
      metalMat
    );
    tsubaRim.rotation.x = Math.PI / 2;
    tsubaRim.scale.set(1.0, 0.88, 1.0);
    tsubaRim.position.set(0, 0.30, 0);
    katana.add(tsubaRim);

    // Brushed brass habaki collar right below guard
    const habaki = new THREE.Mesh(
      new RoundedBoxGeometry(0.098, 0.11, 0.156, 1, 0.012),
      brassMat
    );
    habaki.position.set(0, 0.22, 0);
    katana.add(habaki);

    // Sleek glossy black lacquered saya scabbard curving gently downward
    const sayaPts = [
      new THREE.Vector3(0, 0.18, 0),
      new THREE.Vector3(0.01, -0.58, -0.02),
      new THREE.Vector3(0.04, -1.36, -0.05),
      new THREE.Vector3(0.10, -2.14, -0.08),
    ];
    const sayaCurve = new THREE.CatmullRomCurve3(sayaPts);
    const saya = new THREE.Mesh(
      new THREE.TubeGeometry(sayaCurve, 22, 0.068, 14, false),
      sayaMat
    );
    saya.scale.set(0.68, 1.0, 1.24);
    katana.add(saya);

    // Silver kojiri end cap on bottom of scabbard
    const kojiri = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.058, 0.16, 14),
      metalMat
    );
    kojiri.scale.set(0.68, 1.0, 1.24);
    kojiri.position.set(0.068, -2.16, -0.08);
    kojiri.rotation.z = 0.06;
    katana.add(kojiri);

    // Leather mounting loop bands holding the scabbard to Aki's back strap
    for (const ly of [-0.12, -0.26]) {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.072, 0.018, 8, 18),
        cordMat
      );
      band.rotation.x = Math.PI / 2;
      band.scale.set(0.76, 1.32, 1.0);
      band.position.set(0.003, ly, -0.005);
      katana.add(band);
    }

    // Positioned diagonally so handle peeks cleanly above Aki's right shoulder (viewer-left)
    g.add(katana);
    g.position.set(-0.24, 0.56, -0.04);
    g.rotation.set(0.06, 0.06, 0.50);
    return enableShadows(g);
  }

  function buildEarthGlobeProp() {
    const g = new THREE.Group();
    g.name = 'prop_earth_globe';

    // Rich painterly equirectangular Earth texture (deep oceans, continents, deserts & ice caps)
    const cw = 512;
    const ch = 256;
    const eCanvas = document.createElement('canvas');
    eCanvas.width = cw;
    eCanvas.height = ch;
    const ectx = eCanvas.getContext('2d');

    const oceanGrad = ectx.createLinearGradient(0, 0, 0, ch);
    oceanGrad.addColorStop(0.0, '#1f4f85');
    oceanGrad.addColorStop(0.22, '#0f3c7a');
    oceanGrad.addColorStop(0.50, '#0a2d62');
    oceanGrad.addColorStop(0.78, '#0f3c7a');
    oceanGrad.addColorStop(1.0, '#27598f');
    ectx.fillStyle = oceanGrad;
    ectx.fillRect(0, 0, cw, ch);

    // Subtle deep oceanic current striations
    ectx.fillStyle = 'rgba(72, 148, 224, 0.16)';
    for (const [ox, oy, rx, ry] of [
      [110, 128, 70, 26], [300, 152, 85, 22], [430, 118, 65, 20], [220, 88, 52, 16],
    ]) {
      ectx.beginPath();
      ectx.ellipse(ox, oy, rx, ry, 0.15, 0, Math.PI * 2);
      ectx.fill();
    }

    // Painterly landmass blobs resembling Earth facing Europe/Africa/Asia & Americas
    const drawLand = (pts, fill) => {
      ectx.fillStyle = fill;
      ectx.beginPath();
      ectx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ectx.lineTo(pts[i][0], pts[i][1]);
      ectx.closePath();
      ectx.fill();
    };

    // Eurasia & Europe
    drawLand(
      [[220, 62], [254, 48], [292, 42], [356, 46], [412, 62], [432, 92], [392, 112], [354, 126], [332, 112], [286, 102], [248, 96], [228, 84]],
      '#4d7e52'
    );
    // Warm desert ochre patch across Arabia / Sahara / Central Asia
    drawLand(
      [[232, 106], [288, 104], [306, 124], [280, 138], [228, 132]],
      '#c59e6d'
    );
    // Africa
    drawLand(
      [[226, 104], [286, 102], [308, 126], [298, 166], [272, 198], [252, 194], [244, 152], [220, 132]],
      '#588450'
    );
    // Sahara ochre highlight
    drawLand(
      [[228, 108], [282, 108], [292, 130], [230, 130]],
      '#cea978'
    );
    // North America
    drawLand(
      [[42, 46], [108, 42], [148, 62], [136, 98], [116, 122], [92, 126], [70, 98], [46, 82]],
      '#4d7f55'
    );
    // South America
    drawLand(
      [[112, 128], [146, 136], [164, 162], [142, 206], [122, 208], [114, 174]],
      '#467b4b'
    );
    // Australia
    drawLand(
      [[386, 164], [430, 162], [442, 188], [412, 202], [386, 186]],
      '#b88959'
    );
    // Arctic & Antarctic ice caps
    ectx.fillStyle = '#e7f1fa';
    ectx.fillRect(0, 0, cw, 22);
    ectx.fillRect(0, ch - 26, cw, 26);

    const earthTex = new THREE.CanvasTexture(eCanvas);
    earthTex.colorSpace = THREE.SRGBColorSpace;
    earthTex.anisotropy = 4;

    // Swirling wispy white cloud texture
    const cCanvas = document.createElement('canvas');
    cCanvas.width = cw;
    cCanvas.height = ch;
    const cctx = cCanvas.getContext('2d');
    cctx.clearRect(0, 0, cw, ch);
    cctx.fillStyle = 'rgba(244, 249, 255, 0.72)';
    const clouds = [
      [82, 68, 48, 12, -0.2], [148, 96, 60, 14, 0.1], [238, 76, 54, 13, 0.25],
      [284, 118, 66, 16, -0.15], [346, 86, 58, 12, 0.18], [416, 122, 52, 14, -0.2],
      [194, 152, 72, 15, 0.12], [298, 172, 62, 13, -0.1], [86, 176, 58, 14, 0.2],
      [256, 140, 42, 10, -0.32], [382, 164, 46, 11, 0.22],
    ];
    for (const [x, y, rx, ry, rot] of clouds) {
      cctx.save();
      cctx.translate(x, y);
      cctx.rotate(rot);
      cctx.beginPath();
      cctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      cctx.fill();
      cctx.restore();
    }
    const cloudTex = new THREE.CanvasTexture(cCanvas);
    cloudTex.colorSpace = THREE.SRGBColorSpace;

    // Radiant soft cyan-white halo radial sprite behind globe (matching Friend's iconic aura!)
    const hCanvas = document.createElement('canvas');
    hCanvas.width = 256;
    hCanvas.height = 256;
    const hctx = hCanvas.getContext('2d');
    const hGrad = hctx.createRadialGradient(128, 128, 42, 128, 128, 128);
    hGrad.addColorStop(0.0, 'rgba(220, 238, 255, 0.92)');
    hGrad.addColorStop(0.45, 'rgba(176, 206, 255, 0.56)');
    hGrad.addColorStop(0.75, 'rgba(132, 164, 240, 0.18)');
    hGrad.addColorStop(1.0, 'rgba(110, 140, 224, 0.0)');
    hctx.fillStyle = hGrad;
    hctx.fillRect(0, 0, 256, 256);
    const haloTex = new THREE.CanvasTexture(hCanvas);
    haloTex.colorSpace = THREE.SRGBColorSpace;

    const haloSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: haloTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    haloSprite.scale.set(1.52, 1.52, 1.0);
    g.add(haloSprite);

    // Core miniature Earth sphere facing Eurasia/Africa toward viewer
    const earth = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 36, 28),
      new THREE.MeshStandardMaterial({
        map: earthTex,
        roughness: 0.42,
        metalness: 0.06,
        emissive: 0x163868,
        emissiveIntensity: 0.34,
      })
    );
    earth.rotation.set(0.18, -1.68, 0.12);
    g.add(earth);

    // Subtle swirling semi-transparent cloud sphere
    const cloudShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.392, 32, 24),
      new THREE.MeshStandardMaterial({
        map: cloudTex,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        roughness: 0.85,
        metalness: 0.0,
      })
    );
    cloudShell.rotation.set(0.14, -1.52, -0.08);
    g.add(cloudShell);

    // Luminous pale blue atmospheric rim shell around planet
    const atmo = new THREE.Mesh(
      new THREE.SphereGeometry(0.418, 32, 24),
      new THREE.MeshBasicMaterial({
        color: 0xaed4ff,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    g.add(atmo);

    return g;
  }

  function buildBuntaroPackProp() {
    const g = new THREE.Group();
    g.name = 'prop_buntaro_pack';

    const sageMat = new THREE.MeshStandardMaterial({
      color: 0x8cb8a4,
      roughness: 0.72,
      metalness: 0.04,
    });
    const sageDarkMat = new THREE.MeshStandardMaterial({
      color: 0x5c8071,
      roughness: 0.78,
      metalness: 0.04,
    });
    const strapMat = new THREE.MeshStandardMaterial({
      color: 0x181c22,
      roughness: 0.68,
      metalness: 0.08,
    });
    const buckleMat = new THREE.MeshStandardMaterial({
      color: 0x9aa4b2,
      roughness: 0.34,
      metalness: 0.72,
    });
    const ropeMat = new THREE.MeshStandardMaterial({
      color: 0xd96e3d,
      roughness: 0.84,
      metalness: 0.02,
    });
    const pocketMeshMat = new THREE.MeshStandardMaterial({
      color: 0x455359,
      roughness: 0.82,
      metalness: 0.04,
    });

    const pack = new THREE.Group();

    // Main sculpted vertical alpine pack body
    const body = new THREE.Mesh(
      new RoundedBoxGeometry(1.12, 1.38, 0.56, 3, 0.12),
      sageMat
    );
    body.position.set(0, 0.04, -0.20);
    pack.add(body);

    // Reinforced dark bottom boot panel
    const basePanel = new THREE.Mesh(
      new RoundedBoxGeometry(1.10, 0.28, 0.54, 2, 0.08),
      sageDarkMat
    );
    basePanel.position.set(0, -0.56, -0.20);
    pack.add(basePanel);

    // Rounded overhanging top storm-flap brain lid
    const lid = new THREE.Mesh(
      new RoundedBoxGeometry(1.18, 0.34, 0.64, 3, 0.11),
      sageDarkMat
    );
    lid.position.set(0, 0.68, -0.22);
    lid.rotation.x = 0.08;
    pack.add(lid);

    // Top orange-rust alpine climbing rope coil strapped across lid
    const ropeCoil = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.058, 10, 24),
      ropeMat
    );
    ropeCoil.rotation.x = Math.PI / 2 - 0.12;
    ropeCoil.scale.set(1.25, 0.72, 1.0);
    ropeCoil.position.set(0, 0.86, -0.22);
    pack.add(ropeCoil);

    // Vertical twin black compression straps & silver buckles on outer back face
    for (const side of [-1, 1]) {
      const vStrap = new THREE.Mesh(
        new RoundedBoxGeometry(0.085, 1.32, 0.06, 2, 0.015),
        strapMat
      );
      vStrap.position.set(side * 0.32, 0.10, -0.50);
      pack.add(vStrap);

      const buckle = new THREE.Mesh(
        new RoundedBoxGeometry(0.11, 0.12, 0.08, 1, 0.015),
        buckleMat
      );
      buckle.position.set(side * 0.32, 0.44, -0.51);
      pack.add(buckle);

      // Side stretch mesh pocket & horizontal compression straps
      const sidePocket = new THREE.Mesh(
        new RoundedBoxGeometry(0.14, 0.56, 0.40, 2, 0.05),
        pocketMeshMat
      );
      sidePocket.position.set(side * 0.56, -0.24, -0.20);
      pack.add(sidePocket);

      for (const sy of [-0.04, 0.32]) {
        const hStrap = new THREE.Mesh(
          new RoundedBoxGeometry(0.16, 0.055, 0.46, 1, 0.01),
          strapMat
        );
        hStrap.position.set(side * 0.54, sy, -0.20);
        pack.add(hStrap);
      }
    }

    // Center ice-axe loop holder tab on outer pack face
    const centerStrip = new THREE.Mesh(
      new RoundedBoxGeometry(0.12, 0.74, 0.045, 1, 0.01),
      strapMat
    );
    centerStrip.position.set(0, -0.10, -0.49);
    pack.add(centerStrip);

    // Short dark anchor pads pressing cleanly flush onto back of parka
    for (const side of [-1, 1]) {
      const mount = new THREE.Mesh(
        new RoundedBoxGeometry(0.18, 0.92, 0.16, 2, 0.04),
        strapMat
      );
      mount.position.set(side * 0.36, 0.12, 0.08);
      pack.add(mount);
    }

    g.add(pack);
    return enableShadows(g);
  }

  function buildIceAxeProp() {
    const g = new THREE.Group();
    g.name = 'prop_ice_axe';

    const shaftMat = new THREE.MeshStandardMaterial({
      color: 0xcbd3dc,
      roughness: 0.28,
      metalness: 0.78,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x8f9aa6,
      roughness: 0.22,
      metalness: 0.88,
    });
    const gripMat = new THREE.MeshStandardMaterial({
      color: 0x161a20,
      roughness: 0.84,
      metalness: 0.06,
    });
    const leashMat = new THREE.MeshStandardMaterial({
      color: 0x262e3a,
      roughness: 0.78,
      metalness: 0.04,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xd96e3d,
      roughness: 0.42,
      metalness: 0.25,
    });

    const axe = new THREE.Group();

    // Brushed aluminum shaft
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.034, 1.48, 12),
      shaftMat
    );
    shaft.scale.set(0.75, 1.0, 1.25);
    shaft.position.set(0, 0.34, 0);
    axe.add(shaft);

    // Matte rubberized lower climbing grip sleeve
    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.042, 0.56, 12),
      gripMat
    );
    grip.scale.set(0.82, 1.0, 1.28);
    grip.position.set(0, -0.04, 0);
    axe.add(grip);

    // Bright orange stopper ring above grip
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.050, 0.050, 0.055, 14),
      accentMat
    );
    ring.scale.set(0.82, 1.0, 1.26);
    ring.position.set(0, 0.26, 0);
    axe.add(ring);

    // Lower steel spike ferrule at shaft base
    const spike = new THREE.Mesh(
      new THREE.ConeGeometry(0.042, 0.22, 8),
      steelMat
    );
    spike.rotation.x = Math.PI;
    spike.position.set(0, -0.50, 0);
    axe.add(spike);

    // Forged steel axe head collar block
    const headCollar = new THREE.Mesh(
      new RoundedBoxGeometry(0.095, 0.14, 0.18, 2, 0.02),
      steelMat
    );
    headCollar.position.set(0, 1.08, 0);
    axe.add(headCollar);

    // Curved serrated forward pick blade (+Z forward!)
    const pickShape = new THREE.Shape();
    pickShape.moveTo(0, 0.06);
    pickShape.quadraticCurveTo(0.24, 0.05, 0.50, -0.10);
    pickShape.lineTo(0.46, -0.16);
    pickShape.lineTo(0.38, -0.11);
    pickShape.lineTo(0.32, -0.13);
    pickShape.lineTo(0.24, -0.07);
    pickShape.lineTo(0.16, -0.08);
    pickShape.lineTo(0, -0.04);
    pickShape.closePath();

    const pickGeo = new THREE.ExtrudeGeometry(pickShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    pickGeo.translate(0, 0, -0.018);
    const pickMesh = new THREE.Mesh(pickGeo, steelMat);
    pickMesh.rotation.y = -Math.PI / 2;
    pickMesh.position.set(0, 1.08, 0.06);
    axe.add(pickMesh);

    // Rear flat snow adze tail (-Z backward!)
    const adze = new THREE.Mesh(
      new RoundedBoxGeometry(0.15, 0.032, 0.24, 2, 0.008),
      steelMat
    );
    adze.position.set(0, 1.08, -0.16);
    adze.rotation.x = 0.26;
    axe.add(adze);

    // Nylon wrist leash loop hanging from collar
    const leash = new THREE.Mesh(
      new THREE.TorusGeometry(0.12, 0.014, 8, 20),
      leashMat
    );
    leash.position.set(0, -0.26, -0.06);
    leash.rotation.set(0.35, 0.15, 0.0);
    axe.add(leash);

    axe.rotation.set(0.26, 0.0, 0.0);
    g.add(axe);
    return enableShadows(g);
  }

  function buildFrierenStaffProp() {
    const g = new THREE.Group();
    g.name = 'prop_frieren_staff';

    const shaftMat = new THREE.MeshStandardMaterial({
      color: 0x7c1f25,
      roughness: 0.34,
      metalness: 0.22,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xd9b14c,
      roughness: 0.26,
      metalness: 0.84,
    });
    const rubyMat = new THREE.MeshStandardMaterial({
      color: 0xd9182e,
      emissive: 0x5c0614,
      emissiveIntensity: 0.55,
      roughness: 0.12,
      metalness: 0.18,
    });
    const jewelDarkMat = new THREE.MeshStandardMaterial({
      color: 0x261a20,
      roughness: 0.42,
      metalness: 0.35,
    });

    const staff = new THREE.Group();

    // Long slender crimson-burgundy shaft centered around hand grip (y = 0)
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.032, 3.30, 18),
      shaftMat
    );
    shaft.position.y = 0.28;
    staff.add(shaft);

    // Ornate gold grip bands around her hand
    for (const by of [-0.14, 0.14, 0.88, 1.56]) {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.044, 0.011, 8, 20),
        goldMat
      );
      band.rotation.x = Math.PI / 2;
      band.position.y = by;
      staff.add(band);
    }

    // Gold bottom finial ferrule & tapered pommel tip
    const footCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.038, 0.12, 16),
      goldMat
    );
    footCollar.position.y = -1.36;
    staff.add(footCollar);

    const footTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.042, 0.18, 16),
      goldMat
    );
    footTip.rotation.x = Math.PI;
    footTip.position.y = -1.50;
    staff.add(footTip);

    // Upper gold socket pedestal supporting the crescent finial head
    const headBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.046, 0.16, 18),
      goldMat
    );
    headBase.position.y = 1.94;
    staff.add(headBase);

    const collarFlare = new THREE.Mesh(
      new THREE.TorusGeometry(0.072, 0.018, 10, 22),
      goldMat
    );
    collarFlare.rotation.x = Math.PI / 2;
    collarFlare.position.y = 1.98;
    staff.add(collarFlare);

    // Signature sculpted gold open-crescent loop cradling the crimson orb!
    const crescent = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.042, 14, 38, Math.PI * 1.48),
      goldMat
    );
    crescent.position.set(0, 2.34, 0);
    crescent.rotation.z = -Math.PI * 0.24;
    staff.add(crescent);

    // Flanking graceful tapered golden prongs curving inward along crescent tips
    for (const side of [-1, 1]) {
      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(0.042, 0.22, 12),
        goldMat
      );
      tip.position.set(side * 0.24, 2.58, 0);
      tip.rotation.z = side * 0.72;
      staff.add(tip);

      // Small dark filigree bead near base of head
      const bead = new THREE.Mesh(
        new THREE.SphereGeometry(0.036, 12, 12),
        jewelDarkMat
      );
      bead.position.set(side * 0.12, 2.02, 0);
      staff.add(bead);
    }

    // Glowing translucent-feel crimson-ruby center orb!
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.185, 24, 24),
      rubyMat
    );
    orb.position.set(0, 2.34, 0);
    staff.add(orb);

    // Delicate concentric gold ring framing the ruby orb
    const orbHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.215, 0.011, 8, 30),
      goldMat
    );
    orbHalo.position.set(0, 2.34, 0);
    orbHalo.rotation.y = Math.PI / 2;
    staff.add(orbHalo);

    staff.rotation.set(0.06, 0.0, -0.05);
    g.add(staff);
    return enableShadows(g);
  }

  function buildFernStaffProp() {
    const g = new THREE.Group();
    g.name = 'prop_fern_staff';

    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x624331,
      roughness: 0.72,
      metalness: 0.06,
    });
    const woodDarkMat = new THREE.MeshStandardMaterial({
      color: 0x472f22,
      roughness: 0.78,
      metalness: 0.05,
    });
    const wrapMat = new THREE.MeshStandardMaterial({
      color: 0x563980,
      roughness: 0.68,
      metalness: 0.06,
    });
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: 0x8e7d68,
      roughness: 0.36,
      metalness: 0.74,
    });
    const tasselMat = new THREE.MeshStandardMaterial({
      color: 0x9c2832,
      roughness: 0.62,
      metalness: 0.06,
    });

    const staff = new THREE.Group();

    // Gently curved organic wooden shaft spanning from below knee up above shoulder (x_gsc66052_a_600x600_e6696cfc.jpg)
    const shaftCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.04, -1.78, 0.0),
      new THREE.Vector3(-0.01, -0.82, 0.0),
      new THREE.Vector3(0.01, 0.16, 0.0),
      new THREE.Vector3(-0.02, 1.04, 0.0),
      new THREE.Vector3(0.05, 1.72, 0.0),
      new THREE.Vector3(0.18, 2.18, 0.0),
    ]);
    const shaftGeo = new THREE.TubeGeometry(shaftCurve, 28, 0.046, 12, false);
    staff.add(new THREE.Mesh(shaftGeo, woodMat));

    // Flared sculpted flat wooden tip finial at top of curved staff
    const headCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.06, 1.74, 0.0),
      new THREE.Vector3(0.17, 2.12, 0.0),
      new THREE.Vector3(0.28, 2.46, 0.0),
    ]);
    const headGeo = new THREE.TubeGeometry(headCurve, 14, 0.064, 10, false);
    headGeo.scale(1.0, 1.0, 0.52);
    staff.add(new THREE.Mesh(headGeo, woodDarkMat));

    // Signature tapered bottom bronze ferrule tip
    const bottomCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.050, 0.028, 0.24, 12),
      bronzeMat
    );
    bottomCap.position.set(-0.04, -1.84, 0.0);
    staff.add(bottomCap);

    // Lower purple cloth spiral grip wrap
    const lowerWrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.052, 0.92, 14),
      wrapMat
    );
    lowerWrap.position.set(-0.02, -1.16, 0.0);
    lowerWrap.rotation.z = -0.025;
    staff.add(lowerWrap);

    for (const wy of [-1.52, -1.28, -1.04, -0.82]) {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(0.056, 0.012, 8, 16),
        bronzeMat
      );
      band.rotation.x = Math.PI / 2;
      band.position.set(-0.02, wy, 0.0);
      staff.add(band);
    }

    // Mid-shaft bronze grip collar rings
    for (const [ry, r] of [
      [-0.22, 0.058],
      [-0.08, 0.062],
      [0.06, 0.060],
      [0.20, 0.056],
    ]) {
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, 0.08, 14),
        bronzeMat
      );
      ring.position.set(0.01, ry, 0.0);
      staff.add(ring);
    }

    // Upper neck indigo-purple cloth wrapping right beneath curved paddle head
    const upperWrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.062, 0.058, 0.56, 14),
      wrapMat
    );
    upperWrap.position.set(0.04, 1.56, 0.0);
    upperWrap.rotation.z = -0.14;
    staff.add(upperWrap);

    for (const [bx, by] of [
      [0.00, 1.32],
      [0.08, 1.80],
    ]) {
      const uRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.065, 0.014, 8, 16),
        bronzeMat
      );
      uRing.rotation.x = Math.PI / 2;
      uRing.position.set(bx, by, 0.0);
      staff.add(uRing);
    }

    // Small fluttering crimson ribbon tail hanging softly from upper purple wrap
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.02, 1.48, 0.04),
      new THREE.Vector3(-0.18, 1.24, 0.06),
      new THREE.Vector3(-0.26, 0.94, 0.04),
    ]);
    const tailRibbon = new THREE.Mesh(
      new THREE.TubeGeometry(tailCurve, 12, 0.020, 8, false),
      wrapMat
    );
    staff.add(tailRibbon);

    const tassel = new THREE.Mesh(
      new THREE.ConeGeometry(0.032, 0.14, 10),
      tasselMat
    );
    tassel.position.set(-0.27, 0.86, 0.04);
    tassel.rotation.z = 0.25;
    staff.add(tassel);

    staff.rotation.set(0.04, 0.0, -0.08);
    g.add(staff);
    return enableShadows(g);
  }

  function buildNarutoRasenganProp() {
    const g = new THREE.Group();
    g.name = 'prop_naruto_rasengan';

    // Bright cyan-white spinning chakra core
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xe6f9ff,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.9,
      roughness: 0.15,
      metalness: 0.0,
    });
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 16), coreMat);
    g.add(core);

    // Translucent outer swirling energy aura sphere
    const outerMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.3,
      transparent: true,
      opacity: 0.42,
      roughness: 0.2,
      metalness: 0.0,
      depthWrite: false,
    });
    const outer = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 18), outerMat);
    g.add(outer);

    // Layered chakra spiral swirl ribbons wrapping around core
    const swirlMat = new THREE.MeshStandardMaterial({
      color: 0xf0f9ff,
      emissive: 0x7dd3fc,
      emissiveIntensity: 1.65,
      transparent: true,
      opacity: 0.78,
      roughness: 0.1,
      metalness: 0.0,
    });
    const ringConfigs = [
      { rx: 0.45, ry: 0.25, rz: 0.1, r: 0.27, t: 0.014 },
      { rx: 1.25, ry: 0.85, rz: 0.6, r: 0.285, t: 0.013 },
      { rx: -0.7, ry: 1.1, rz: -0.35, r: 0.26, t: 0.012 },
      { rx: 0.15, ry: -0.9, rz: 1.15, r: 0.30, t: 0.011 },
    ];
    for (const cfg of ringConfigs) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(cfg.r, cfg.t, 8, 28, Math.PI * 1.55), swirlMat);
      ring.rotation.set(cfg.rx, cfg.ry, cfg.rz);
      g.add(ring);
    }

    g.position.set(0.0, 0.24, 0.02);
    return g;
  }

  function buildSakuraKunaiProp() {
    const g = new THREE.Group();
    g.name = 'prop_sakura_kunai';
    g.userData.uprightInWorld = true;

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.28,
      metalness: 0.88,
    });
    const darkSteelMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.45,
      metalness: 0.72,
    });
    const wrapMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.86,
      metalness: 0.05,
    });

    const kunai = new THREE.Group();

    // Diamond-beveled leaf blade
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0.0, 0.0);
    bladeShape.lineTo(0.095, 0.16);
    bladeShape.lineTo(0.0, 0.72);
    bladeShape.lineTo(-0.095, 0.16);
    bladeShape.closePath();

    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.024,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    bladeGeo.translate(0, 0.18, -0.012);
    const blade = new THREE.Mesh(bladeGeo, steelMat);
    kunai.add(blade);

    // Center bevel ridge line on both faces for crisp shinobi steel look
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.56, 0.052), darkSteelMat);
    ridge.position.set(0, 0.50, 0);
    kunai.add(ridge);

    // Guard neck collar
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.040, 0.08, 12), darkSteelMat);
    collar.position.set(0, 0.14, 0);
    kunai.add(collar);

    // Cloth-wrapped grip handle
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.033, 0.34, 12), wrapMat);
    handle.position.set(0, -0.06, 0);
    kunai.add(handle);

    for (const wy of [-0.17, -0.10, -0.03, 0.04]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.008, 6, 14), darkSteelMat);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, wy, 0);
      kunai.add(band);
    }

    // Classic shinobi pommel ring
    const pommel = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.016, 10, 20), darkSteelMat);
    pommel.position.set(0, -0.28, 0);
    kunai.add(pommel);

    kunai.rotation.set(0.18, 0.25, -0.45);
    g.add(kunai);
    return enableShadows(g);
  }

  function buildNamiClimaTactProp() {
    const g = new THREE.Group();
    g.name = 'prop_nami_climatact';
    g.userData.uprightInWorld = true;

    const blueMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.28,
      metalness: 0.35,
    });
    const whiteMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.34,
      metalness: 0.18,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.25,
      metalness: 0.85,
    });

    const staff = new THREE.Group();

    // Central white grip segment
    const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 1.05, 16), whiteMat);
    mid.position.set(0, 0.0, 0);
    staff.add(mid);

    // Upper & lower sky-blue segmented weather rods
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 1.08, 16), blueMat);
    upper.position.set(0, 1.06, 0);
    staff.add(upper);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 1.02, 16), blueMat);
    lower.position.set(0, -1.03, 0);
    staff.add(lower);

    // Brushed gold collar bands separating staff segments
    for (const gy of [-1.52, -0.53, 0.53, 1.59]) {
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.075, 16), goldMat);
      collar.position.set(0, gy, 0);
      staff.add(collar);
    }

    // Iconic glossy cyan-blue orb tips at both ends
    for (const ey of [-1.62, 1.69]) {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 18, 14), blueMat);
      orb.position.set(0, ey, 0);
      staff.add(orb);
    }

    staff.rotation.set(0.06, 0.0, -0.14);
    g.add(staff);
    return enableShadows(g);
  }

  function buildOdmSnapBladeGroup(reverseGrip = false) {
    const bladeGroup = new THREE.Group();

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xdbe3ec,
      roughness: 0.24,
      metalness: 0.88,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: 0x3f4752,
      roughness: 0.42,
      metalness: 0.78,
    });
    const gripMat = new THREE.MeshStandardMaterial({
      color: 0x1e242c,
      roughness: 0.65,
      metalness: 0.35,
    });
    const lineMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.38,
      metalness: 0.72,
    });

    // Pistol-style mechanical ODM grip handle + trigger guard + lever
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.34, 0.095), gripMat);
    grip.position.set(0, 0.0, 0);
    bladeGroup.add(grip);

    const triggerLever = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.20, 0.036), darkMetalMat);
    triggerLever.position.set(0, -0.02, 0.068);
    triggerLever.rotation.x = 0.14;
    bladeGroup.add(triggerLever);

    // Steel handguard cage & gas-release collar
    const guardFrame = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.26), darkMetalMat);
    guardFrame.position.set(0, 0.19, 0.04);
    bladeGroup.add(guardFrame);

    const guardSide = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.34, 0.028), darkMetalMat);
    guardSide.position.set(0, 0.01, -0.09);
    bladeGroup.add(guardSide);

    const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.065, 0.18), darkMetalMat);
    pommel.position.set(0, -0.18, 0.01);
    bladeGroup.add(pommel);

    // Long slender ultra-hard steel box-cutter snap blade with beveled tip
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.042, 0.0);
    bladeShape.lineTo(0.042, 0.0);
    bladeShape.lineTo(0.042, 1.56);
    bladeShape.lineTo(-0.042, 1.78);
    bladeShape.closePath();

    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 1,
    });
    bladeGeo.rotateY(Math.PI / 2);
    bladeGeo.translate(-0.008, 0.22, 0.0);
    const blade = new THREE.Mesh(bladeGeo, steelMat);
    bladeGroup.add(blade);

    // Iconic diagonal breakable snap-blade grooves along the steel
    for (let i = 0; i < 6; i++) {
      const groove = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.012, 0.096), lineMat);
      groove.position.set(0, 0.44 + i * 0.22, 0.0);
      groove.rotation.x = 0.45;
      bladeGroup.add(groove);
    }

    if (reverseGrip) {
      bladeGroup.rotation.set(Math.PI * 0.72, 0.28, -0.35);
      bladeGroup.position.set(0.02, -0.02, 0.04);
    } else {
      bladeGroup.rotation.set(-0.34, 0.22, 0.26);
      bladeGroup.position.set(0.0, 0.02, 0.02);
    }
    return bladeGroup;
  }

  function buildMikasaOdmBladeProp() {
    const g = new THREE.Group();
    g.name = 'prop_mikasa_odm_blade';
    g.userData.uprightInWorld = true;
    g.add(buildOdmSnapBladeGroup(false));
    return enableShadows(g);
  }

  function buildLeviOdmBladeProp() {
    const g = new THREE.Group();
    g.name = 'prop_levi_odm_blade';
    g.userData.uprightInWorld = true;
    g.add(buildOdmSnapBladeGroup(true));
    return enableShadows(g);
  }

  function buildShinobuNichirinProp() {
    const g = new THREE.Group();
    g.name = 'prop_shinobu_nichirin';
    g.userData.uprightInWorld = true;

    const handleWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.72,
      metalness: 0.05,
    });
    const mintMat = new THREE.MeshStandardMaterial({
      color: 0x5eead4,
      roughness: 0.34,
      metalness: 0.25,
    });
    const violetMat = new THREE.MeshStandardMaterial({
      color: 0x8b5cf6,
      emissive: 0x4c1d95,
      emissiveIntensity: 0.22,
      roughness: 0.30,
      metalness: 0.45,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.20,
      metalness: 0.90,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.28,
      metalness: 0.85,
    });

    const katana = new THREE.Group();

    // Slender white & mint diamond-wrapped hilt
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.028, 0.46, 12), handleWhiteMat);
    hilt.position.y = -0.02;
    katana.add(hilt);

    for (let i = 0; i < 6; i++) {
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.008, 6, 12), mintMat);
      wrap.rotation.x = Math.PI / 2;
      wrap.rotation.y = i % 2 === 0 ? 0.35 : -0.35;
      wrap.position.y = -0.18 + i * 0.068;
      katana.add(wrap);
    }

    const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.030, 0.045, 12), goldMat);
    pommel.position.y = -0.25;
    katana.add(pommel);

    // Iconic 4-lobed mint & orange-edged butterfly-wing tsuba guard
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const lobe = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.024, 14), mintMat);
        lobe.position.set(sx * 0.056, 0.22, sz * 0.042);
        katana.add(lobe);
      }
    }
    const tsubaRim = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.036, 14), goldMat);
    tsubaRim.position.y = 0.22;
    katana.add(tsubaRim);

    // Ultra-slender Insect Hashira stinger blade (narrow midsection flaring at tip!)
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.018, 1.18, 0.018), violetMat);
    spine.position.set(0, 0.83, -0.010);
    katana.add(spine);

    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.012, 0.0);
    bladeShape.lineTo(0.012, 0.0);
    bladeShape.lineTo(0.010, 0.96);
    bladeShape.lineTo(0.034, 1.18);
    bladeShape.lineTo(0.0, 1.48);
    bladeShape.lineTo(-0.022, 1.18);
    bladeShape.lineTo(-0.010, 0.96);
    bladeShape.closePath();

    const stingerGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.010,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.003,
      bevelSegments: 1,
    });
    stingerGeo.rotateY(Math.PI / 2);
    stingerGeo.translate(-0.005, 0.24, 0.01);
    const blade = new THREE.Mesh(stingerGeo, steelMat);
    katana.add(blade);

    katana.rotation.set(0.18, 0.22, -0.24);
    g.add(katana);
    return enableShadows(g);
  }

  function buildRengokuNichirinProp() {
    const g = new THREE.Group();
    g.name = 'prop_rengoku_nichirin';
    g.userData.uprightInWorld = true;

    const handleWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.72,
      metalness: 0.06,
    });
    const crimsonMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.28,
      roughness: 0.28,
      metalness: 0.35,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xb45309,
      emissiveIntensity: 0.16,
      roughness: 0.22,
      metalness: 0.85,
    });
    const darkBladeMat = new THREE.MeshStandardMaterial({
      color: 0x171717,
      roughness: 0.22,
      metalness: 0.92,
    });
    const flameEdgeMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.65,
      roughness: 0.20,
      metalness: 0.35,
    });

    const katana = new THREE.Group();

    // White grip with crimson diamond accents & gold pommel
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.034, 0.52, 14), handleWhiteMat);
    hilt.position.y = -0.02;
    katana.add(hilt);

    for (let i = 0; i < 6; i++) {
      const diamond = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.042, 0.076), crimsonMat);
      diamond.position.y = -0.18 + i * 0.072;
      katana.add(diamond);
    }

    const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.036, 0.055, 14), goldMat);
    pommel.position.y = -0.29;
    katana.add(pommel);

    // Iconic crimson-gold blazing flame-tongue tsuba guard!
    const tsubaCore = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.030, 18), goldMat);
    tsubaCore.position.y = 0.25;
    katana.add(tsubaCore);

    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * Math.PI * 2;
      const tongue = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.13, 8), crimsonMat);
      tongue.position.set(Math.sin(ang) * 0.13, 0.25, Math.cos(ang) * 0.13);
      tongue.rotation.set(Math.cos(ang) * (Math.PI * 0.5), 0, -Math.sin(ang) * (Math.PI * 0.5));
      katana.add(tongue);
    }

    // Dark steel blade body + blazing red-orange flame wave edge etching!
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.044, 0.0);
    bladeShape.lineTo(0.044, 0.0);
    bladeShape.lineTo(0.038, 1.48);
    bladeShape.lineTo(-0.008, 1.72);
    bladeShape.lineTo(-0.048, 1.48);
    bladeShape.closePath();

    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.004,
      bevelSegments: 1,
    });
    bladeGeo.rotateY(Math.PI / 2);
    bladeGeo.translate(-0.009, 0.27, 0.0);
    katana.add(new THREE.Mesh(bladeGeo, darkBladeMat));

    const edgeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 1.48, 0.024), flameEdgeMat);
    edgeStrip.position.set(0, 1.01, 0.040);
    katana.add(edgeStrip);

    katana.rotation.set(0.14, 0.20, -0.22);
    g.add(katana);
    return enableShadows(g);
  }

  function buildAgniFirePunchProp() {
    const g = new THREE.Group();
    g.name = 'prop_agni_firepunch';

    // Real searing Fire Punch regeneration hellfire bursting off his cybernetic fist!
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xfff3a0,
      emissive: 0xffc300,
      emissiveIntensity: 1.95,
      roughness: 0.14,
      metalness: 0.0,
    });
    const innerMat = new THREE.MeshStandardMaterial({
      color: 0xff6b00,
      emissive: 0xf97316,
      emissiveIntensity: 1.55,
      transparent: true,
      opacity: 0.88,
      roughness: 0.18,
      metalness: 0.0,
      depthWrite: false,
    });
    const outerMat = new THREE.MeshStandardMaterial({
      color: 0xd90429,
      emissive: 0xb91c1c,
      emissiveIntensity: 1.25,
      transparent: true,
      opacity: 0.72,
      roughness: 0.22,
      metalness: 0.0,
      depthWrite: false,
    });
    const emberMat = new THREE.MeshStandardMaterial({
      color: 0xffedd5,
      emissive: 0xff8c00,
      emissiveIntensity: 2.2,
      roughness: 0.1,
      metalness: 0.0,
    });

    const core = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), coreMat);
    core.scale.set(1.08, 1.24, 1.08);
    g.add(core);

    const flameSpecs = [
      { pos: [0.0, 0.30, 0.02], rot: [0.12, 0.2, 0.05], r: 0.19, h: 0.64, mat: innerMat },
      { pos: [-0.15, 0.26, 0.08], rot: [0.22, 0.0, 0.38], r: 0.16, h: 0.56, mat: innerMat },
      { pos: [0.16, 0.28, -0.06], rot: [-0.18, 0.1, -0.34], r: 0.15, h: 0.60, mat: outerMat },
      { pos: [0.04, 0.40, -0.14], rot: [-0.30, 0.3, 0.08], r: 0.14, h: 0.72, mat: outerMat },
      { pos: [-0.08, 0.24, -0.16], rot: [-0.28, -0.2, 0.24], r: 0.13, h: 0.54, mat: outerMat },
      { pos: [0.10, 0.20, 0.16], rot: [0.32, 0.2, -0.22], r: 0.13, h: 0.48, mat: innerMat },
      { pos: [-0.02, 0.46, 0.08], rot: [0.18, 0.1, -0.14], r: 0.11, h: 0.58, mat: outerMat },
    ];
    for (const f of flameSpecs) {
      const tongue = new THREE.Mesh(new THREE.ConeGeometry(f.r, f.h, 10), f.mat);
      tongue.position.set(f.pos[0], f.pos[1], f.pos[2]);
      tongue.rotation.set(f.rot[0], f.rot[1], f.rot[2]);
      g.add(tongue);
    }

    const emberCoords = [
      [0.24, 0.56, 0.14, 0.028],
      [-0.22, 0.64, -0.06, 0.024],
      [0.08, 0.78, -0.12, 0.022],
      [-0.14, 0.50, 0.20, 0.020],
    ];
    for (const [ex, ey, ez, er] of emberCoords) {
      const ember = new THREE.Mesh(new THREE.OctahedronGeometry(er, 0), emberMat);
      ember.position.set(ex, ey, ez);
      g.add(ember);
    }

    g.position.set(0.0, 0.06, 0.04);
    return g;
  }

  function buildKakashiChidoriProp() {
    const g = new THREE.Group();
    g.name = 'prop_kakashi_chidori';

    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xf4fdff,
      emissive: 0x7dd3fc,
      emissiveIntensity: 2.3,
      roughness: 0.12,
      metalness: 0.0,
    });
    const auraMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.5,
      transparent: true,
      opacity: 0.44,
      roughness: 0.18,
      metalness: 0.0,
      depthWrite: false,
    });
    const boltMat = new THREE.MeshStandardMaterial({
      color: 0xe0f7ff,
      emissive: 0x38bdf8,
      emissiveIntensity: 2.1,
      roughness: 0.1,
      metalness: 0.0,
    });

    const core = new THREE.Mesh(new THREE.SphereGeometry(0.18, 18, 14), coreMat);
    g.add(core);

    const aura = new THREE.Mesh(new THREE.SphereGeometry(0.31, 20, 16), auraMat);
    g.add(aura);

    // Jagged multi-directional Chidori lightning bolts crackling out of Kakashi's palm!
    const boltDirs = [
      [0.0, 1.0, 0.2],
      [-0.75, 0.65, 0.25],
      [0.75, 0.68, 0.22],
      [-0.85, 0.15, 0.45],
      [0.82, 0.20, 0.48],
      [-0.45, 0.85, -0.35],
      [0.48, 0.82, -0.32],
      [0.0, 0.45, 0.88],
      [-0.52, -0.35, 0.65],
      [0.54, -0.32, 0.62],
    ];
    for (let i = 0; i < boltDirs.length; i++) {
      const dir = new THREE.Vector3(boltDirs[i][0], boltDirs[i][1], boltDirs[i][2]).normalize();
      const perp = new THREE.Vector3(dir.y, -dir.x, 0.35).normalize();
      const perp2 = new THREE.Vector3().crossVectors(dir, perp).normalize();
      const sgn = i % 2 === 0 ? 1 : -1;
      const pts = [
        dir.clone().multiplyScalar(0.12),
        dir.clone().multiplyScalar(0.28).addScaledVector(perp, sgn * 0.11),
        dir.clone().multiplyScalar(0.45).addScaledVector(perp, -sgn * 0.09).addScaledVector(perp2, 0.08),
        dir.clone().multiplyScalar(0.64).addScaledVector(perp, sgn * 0.05),
      ];
      const boltGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.014, 5, false);
      g.add(new THREE.Mesh(boltGeo, boltMat));

      const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), boltMat);
      spark.position.copy(pts[3]).addScaledVector(dir, 0.08);
      g.add(spark);
    }

    g.position.set(0.0, 0.10, 0.04);
    return g;
  }

  function buildMegunaShrineProp() {
    const g = new THREE.Group();
    g.name = 'prop_meguna_shrine';

    const darkCoreMat = new THREE.MeshStandardMaterial({
      color: 0x1a0408,
      emissive: 0x991b1b,
      emissiveIntensity: 1.4,
      roughness: 0.25,
      metalness: 0.2,
    });
    const crimsonSlashMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 2.0,
      transparent: true,
      opacity: 0.88,
      roughness: 0.12,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    const auraMat = new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      emissive: 0xb91c1c,
      emissiveIntensity: 1.1,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });

    const core = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 14), darkCoreMat);
    g.add(core);

    const aura = new THREE.Mesh(new THREE.SphereGeometry(0.29, 18, 14), auraMat);
    g.add(aura);

    // Razor-sharp Dismantle cursed slash arcs orbiting Sukuna's clawed hand!
    const slashConfigs = [
      { rx: 0.35, ry: 0.25, rz: 0.4, r: 0.34, t: 0.015 },
      { rx: -0.65, ry: 0.95, rz: -0.3, r: 0.38, t: 0.014 },
      { rx: 1.15, ry: -0.55, rz: 0.7, r: 0.32, t: 0.013 },
      { rx: -0.20, ry: -1.10, rz: 1.25, r: 0.42, t: 0.012 },
    ];
    for (const sc of slashConfigs) {
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(sc.r, sc.t, 6, 22, Math.PI * 0.82),
        crimsonSlashMat
      );
      arc.scale.set(1.0, 1.0, 0.28);
      arc.rotation.set(sc.rx, sc.ry, sc.rz);
      g.add(arc);
    }

    g.position.set(0.0, 0.08, 0.04);
    return g;
  }

  function buildBrookTopHatProp() {
    const g = new THREE.Group();
    g.name = 'prop_brook_tophat';

    const hatBlackMat = new THREE.MeshStandardMaterial({
      color: 0x181722,
      roughness: 0.62,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const bandPurpleMat = new THREE.MeshStandardMaterial({
      color: 0x7e22ce,
      roughness: 0.44,
      metalness: 0.14,
      side: THREE.DoubleSide,
    });

    // Flared Victorian top hat crown & curled brim (bottom-to-top LatheGeometry)
    const crownPts = [
      new THREE.Vector2(0.36, 0.0),
      new THREE.Vector2(0.36, 0.14),
      new THREE.Vector2(0.38, 0.38),
      new THREE.Vector2(0.43, 0.64),
      new THREE.Vector2(0.28, 0.65),
      new THREE.Vector2(0.002, 0.64),
    ];
    g.add(new THREE.Mesh(new THREE.LatheGeometry(crownPts, 40), hatBlackMat));

    // Royal purple satin hatband
    const bandPts = [
      new THREE.Vector2(0.366, 0.015),
      new THREE.Vector2(0.366, 0.115),
    ];
    g.add(new THREE.Mesh(new THREE.LatheGeometry(bandPts, 40), bandPurpleMat));

    // Sweeping curled top hat brim
    const brimPts = [
      new THREE.Vector2(0.35, 0.01),
      new THREE.Vector2(0.50, -0.01),
      new THREE.Vector2(0.62, 0.018),
      new THREE.Vector2(0.64, 0.042),
    ];
    const brim = new THREE.Mesh(new THREE.LatheGeometry(brimPts, 44), hatBlackMat);
    g.add(brim);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.635, 0.016, 8, 44), hatBlackMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.040;
    g.add(rim);

    // Perched jauntily atop Brook's huge Afro tilted toward viewer-LEFT!
    const currentState = getState();
    const hairMeta = CHARACTER_PARTS.hair[currentState.hair] || CHARACTER_PARTS.hair.brook;
    g.position.set(-0.26, 0.34 + (hairMeta.hatLiftY || 0), -0.10);
    g.rotation.set(-0.12 + (hairMeta.hatExtraTilt || 0), 0.08, 0.30);
    return enableShadows(g);
  }

  function buildBrookCaneProp() {
    const g = new THREE.Group();
    g.name = 'prop_brook_cane';
    g.userData.uprightInWorld = true;

    const canePurpleMat = new THREE.MeshStandardMaterial({
      color: 0x8b5cf6,
      roughness: 0.34,
      metalness: 0.18,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xd4a438,
      roughness: 0.26,
      metalness: 0.85,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.28,
      metalness: 0.85,
    });

    const cane = new THREE.Group();

    // Long slender lavender-purple Soul Solid sword-cane shaft extending down cleanly beside hand
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.030, 2.25, 14), canePurpleMat);
    shaft.position.y = -1.04;
    cane.add(shaft);

    // Curved J-hook cane handle arching cleanly over Brook's bony fingers
    const hookCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.08, 0),
      new THREE.Vector3(0, 0.24, 0.04),
      new THREE.Vector3(0, 0.32, 0.16),
      new THREE.Vector3(0, 0.26, 0.28),
      new THREE.Vector3(0, 0.16, 0.30),
    ]);
    cane.add(new THREE.Mesh(new THREE.TubeGeometry(hookCurve, 16, 0.036, 10, false), canePurpleMat));

    // Gold sheath seam ring + silver bottom ferrule tip
    for (const [ry, r] of [[0.06, 0.042], [-2.08, 0.036]]) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.065, 14), goldMat);
      ring.position.y = ry;
      cane.add(ring);
    }
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.018, 0.14, 12), steelMat);
    tip.position.y = -2.18;
    cane.add(tip);

    cane.rotation.set(0.06, 0.0, 0.05);
    g.add(cane);
    return enableShadows(g);
  }

  function buildFarneseRapierProp() {
    const g = new THREE.Group();
    g.name = 'prop_farnese_rapier';
    g.userData.uprightInWorld = true;

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.24,
      metalness: 0.88,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.18,
      metalness: 0.92,
    });
    const gripMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.62,
      metalness: 0.08,
    });

    const sword = new THREE.Group();

    // Ribbed ivory grip & ornate golden pommel
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.030, 0.36, 12), gripMat);
    grip.position.y = -0.02;
    sword.add(grip);

    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), goldMat);
    pommel.position.y = -0.22;
    sword.add(pommel);

    // Sculpted gold clam-shell swept hilt guard (matching Farnese Berserk reference!)
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), goldMat);
    shell.scale.set(1.25, 0.72, 0.85);
    shell.rotation.x = Math.PI;
    shell.position.set(0, 0.22, 0.02);
    sword.add(shell);

    for (let r = -2; r <= 2; r++) {
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.22, 8), goldMat);
      rib.position.set(r * 0.042, 0.17, 0.075);
      rib.rotation.z = r * -0.18;
      rib.rotation.x = -0.35;
      sword.add(rib);
    }

    // Curved golden knuckle bow connecting guard & pommel + crossguard quillons
    const bowCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.18, 0.14),
      new THREE.Vector3(0, 0.02, 0.19),
      new THREE.Vector3(0, -0.18, 0.10),
      new THREE.Vector3(0, -0.22, 0.0),
    ]);
    sword.add(new THREE.Mesh(new THREE.TubeGeometry(bowCurve, 14, 0.015, 8, false), goldMat));

    const quillon = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.42, 10), goldMat);
    quillon.rotation.z = Math.PI / 2;
    quillon.position.set(0, 0.18, 0.0);
    sword.add(quillon);

    // Long slender gleaming tapered steel rapier blade pointing cleanly forward & diagonal!
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.036, 1.92, 4), steelMat);
    blade.scale.set(0.55, 1.0, 1.25);
    blade.position.set(0, 1.16, 0);
    sword.add(blade);

    sword.rotation.set(0.95, 0.35, -0.45);
    g.add(sword);
    return enableShadows(g);
  }

  function buildTsunadeChakraProp() {
    const g = new THREE.Group();
    g.name = 'prop_tsunade_chakra';

    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xd1fae5,
      emissive: 0x34d399,
      emissiveIntensity: 2.2,
      roughness: 0.14,
      metalness: 0.0,
    });
    const auraMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 1.5,
      transparent: true,
      opacity: 0.45,
      roughness: 0.16,
      metalness: 0.0,
      depthWrite: false,
    });
    const wispMat = new THREE.MeshStandardMaterial({
      color: 0x6ee7b7,
      emissive: 0x34d399,
      emissiveIntensity: 1.8,
      transparent: true,
      opacity: 0.78,
      roughness: 0.12,
      metalness: 0.0,
    });

    const core = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 14), coreMat);
    g.add(core);

    const aura = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 16), auraMat);
    g.add(aura);

    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26 + i * 0.03, 0.015, 8, 28), wispMat);
      ring.rotation.set(0.55 * i, 0.85 * i, 0.35 * i);
      g.add(ring);
    }

    return g;
  }

  function buildTobiKamuiProp() {
    const g = new THREE.Group();
    g.name = 'prop_tobi_kamui';

    const voidMat = new THREE.MeshStandardMaterial({
      color: 0x09090b,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.2,
    });
    const warpOrangeMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 1.65,
      transparent: true,
      opacity: 0.76,
      roughness: 0.18,
      metalness: 0.0,
    });
    const warpRedMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.85,
      transparent: true,
      opacity: 0.72,
      roughness: 0.18,
      metalness: 0.0,
    });

    const voidCore = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 14), voidMat);
    g.add(voidCore);

    for (let a = 0; a < 5; a++) {
      const baseTheta = (a / 5) * Math.PI * 2;
      const pts = [];
      for (let s = 0; s <= 12; s++) {
        const t = s / 12;
        const r = 0.08 + t * 0.36;
        const ang = baseTheta + t * 1.9;
        pts.push(new THREE.Vector3(Math.cos(ang) * r, Math.sin(ang) * r, (t - 0.5) * 0.14));
      }
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.015, 6, false),
        a % 2 === 0 ? warpOrangeMat : warpRedMat
      );
      g.add(tube);
    }

    return g;
  }

  function buildOrihimeRikkaProp() {
    const g = new THREE.Group();
    g.name = 'prop_orihime_rikka';

    const shieldMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
      transparent: true,
      opacity: 0.42,
      roughness: 0.16,
      metalness: 0.05,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfbbf24,
      emissiveIntensity: 2.0,
      roughness: 0.14,
      metalness: 0.2,
    });

    const barrierDisc = new THREE.Mesh(new THREE.CircleGeometry(0.42, 6), shieldMat);
    g.add(barrierDisc);

    const barrierRing = new THREE.Mesh(new THREE.RingGeometry(0.39, 0.44, 6), rimMat);
    g.add(barrierRing);

    const innerRing = new THREE.Mesh(new THREE.RingGeometry(0.20, 0.225, 6), rimMat);
    g.add(innerRing);

    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), rimMat);
      orb.position.set(Math.cos(a) * 0.415, Math.sin(a) * 0.415, 0.01);
      g.add(orb);
    }

    return g;
  }

  function buildMarinBagProp() {
    const g = new THREE.Group();
    g.name = 'prop_marin_bag';

    const bagNavyMat = new THREE.MeshStandardMaterial({
      color: 0x1e3a5f,
      roughness: 0.72,
      metalness: 0.05,
    });
    const strapMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.74,
      metalness: 0.06,
    });
    const zipMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.24,
      metalness: 0.85,
    });
    const charmPinkMat = new THREE.MeshStandardMaterial({
      color: 0xfb7185,
      emissive: 0xe11d48,
      emissiveIntensity: 0.15,
      roughness: 0.45,
      metalness: 0.04,
    });

    const bag = new THREE.Group();

    const body = new THREE.Mesh(
      new RoundedBoxGeometry(0.76, 0.56, 0.26, 3, 0.06),
      bagNavyMat
    );
    bag.add(body);

    const frontPocket = new THREE.Mesh(
      new RoundedBoxGeometry(0.64, 0.36, 0.06, 2, 0.025),
      bagNavyMat
    );
    frontPocket.position.set(0, -0.06, -0.14);
    bag.add(frontPocket);

    const zipBar = new THREE.Mesh(
      new RoundedBoxGeometry(0.58, 0.025, 0.02, 1, 0.005),
      zipMat
    );
    zipBar.position.set(0, 0.10, -0.17);
    bag.add(zipBar);

    const strap = new THREE.Mesh(
      new THREE.TorusGeometry(0.26, 0.028, 8, 22, Math.PI),
      strapMat
    );
    strap.position.set(0, 0.26, 0);
    bag.add(strap);

    const charm = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.068, 0),
      charmPinkMat
    );
    charm.position.set(-0.34, 0.14, -0.16);
    bag.add(charm);

    // Position neatly behind/beside Marin's viewer-left hip clear of her flowing waves
    bag.position.set(-0.56, -0.32, 0.12);
    bag.rotation.set(0.10, -0.35, -0.22);
    g.add(bag);

    return enableShadows(g);
  }

  function buildRoshiShellProp() {
    const g = new THREE.Group();
    g.name = 'prop_roshi_shell';

    const purpleMat = new THREE.MeshStandardMaterial({
      color: 0x7e22ce,
      roughness: 0.56,
      metalness: 0.08,
    });
    const darkPlumMat = new THREE.MeshStandardMaterial({
      color: 0x4c1d95,
      roughness: 0.62,
      metalness: 0.08,
    });
    const creamRimMat = new THREE.MeshStandardMaterial({
      color: 0xe7e2d4,
      roughness: 0.66,
      metalness: 0.04,
    });

    const shell = new THREE.Group();

    // Rounded convex purple turtle carapace dome sitting cleanly behind torso
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.92, 24, 18), purpleMat);
    dome.scale.set(0.98, 1.24, 0.56);
    shell.add(dome);

    // Cream-ivory outer rim ring around shell perimeter
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.90, 0.095, 12, 30), creamRimMat);
    rim.scale.set(1.0, 1.25, 0.72);
    rim.position.z = 0.06;
    shell.add(rim);

    // Carved dark plum scute seam grooves across back of carapace
    for (const ry of [-0.36, 0.0, 0.36]) {
      const seam = new THREE.Mesh(
        new RoundedBoxGeometry(1.18, 0.045, 0.10, 1, 0.01),
        darkPlumMat
      );
      seam.position.set(0, ry, -0.44 + Math.abs(ry) * 0.15);
      shell.add(seam);
    }
    const centerSpine = new THREE.Mesh(
      new RoundedBoxGeometry(0.05, 1.66, 0.10, 1, 0.01),
      darkPlumMat
    );
    centerSpine.position.set(0, 0, -0.46);
    shell.add(centerSpine);

    shell.position.set(0, 0.08, -0.26);
    g.add(shell);
    return enableShadows(g);
  }

  function buildRoshiStaffProp() {
    const g = new THREE.Group();
    g.name = 'prop_roshi_staff';
    g.userData.uprightInWorld = true;

    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x8b5a2b,
      roughness: 0.78,
      metalness: 0.04,
    });
    const darkBarkMat = new THREE.MeshStandardMaterial({
      color: 0x5c3a1a,
      roughness: 0.84,
      metalness: 0.02,
    });

    const staff = new THREE.Group();
    // Gnarled curved wooden shaft reaching cleanly from Roshi's upper shoulder toward floor
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, -1.42, 0.0),
      new THREE.Vector3(0.04, -0.68, 0.02),
      new THREE.Vector3(-0.03, 0.0, 0.0),
      new THREE.Vector3(0.04, 0.72, -0.02),
      new THREE.Vector3(-0.02, 1.18, 0.02),
    ]);
    const shaft = new THREE.Mesh(new THREE.TubeGeometry(curve, 22, 0.052, 10, false), woodMat);
    staff.add(shaft);

    // Sculpted 3-knob gnarled crown at top of hermit staff
    for (const [kx, ky, kr] of [[-0.03, 1.24, 0.125], [0.04, 1.44, 0.14], [-0.02, 1.62, 0.11]]) {
      const knob = new THREE.Mesh(new THREE.SphereGeometry(kr, 12, 10), woodMat);
      knob.scale.set(1.0, 1.25, 0.95);
      knob.position.set(kx, ky, 0.02);
      staff.add(knob);
    }

    const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.042, 0.10, 10), darkBarkMat);
    ferrule.position.set(0.0, -1.45, 0.0);
    staff.add(ferrule);

    staff.rotation.set(0.08, 0, 0.05);
    g.add(staff);
    return enableShadows(g);
  }

  function buildRobinGlassesProp() {
    const g = new THREE.Group();
    g.name = 'prop_robin_glasses';

    const rimMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.28,
      metalness: 0.82,
    });
    const violetLensMat = new THREE.MeshStandardMaterial({
      color: 0x7c3aed,
      emissive: 0x3b0764,
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.82,
      roughness: 0.14,
      metalness: 0.35,
    });

    const glasses = new THREE.Group();
    const bridge = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.024, 0.024, 1, 0.005), rimMat);
    glasses.add(bridge);

    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.018, 8, 22), rimMat);
      rim.scale.set(1.22, 0.84, 1.0);
      rim.position.set(side * 0.19, 0, 0);
      glasses.add(rim);

      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.132, 20), violetLensMat);
      lens.scale.set(1.22, 0.84, 1.0);
      lens.position.set(side * 0.19, 0, 0.004);
      glasses.add(lens);

      const arm = new THREE.Mesh(new RoundedBoxGeometry(0.02, 0.02, 0.32, 1, 0.004), rimMat);
      arm.position.set(side * 0.34, 0, -0.16);
      glasses.add(arm);
    }

    // Perched flush atop Nico Robin's slicked-back crown forehead hairline
    glasses.position.set(0, 0.61, 0.35);
    glasses.rotation.set(-0.72, 0, 0);
    g.add(glasses);
    return enableShadows(g);
  }

  function buildRobinHanaProp() {
    const g = new THREE.Group();
    g.name = 'prop_robin_hana';

    const petalMat = new THREE.MeshStandardMaterial({
      color: 0xf9a8d4,
      emissive: 0xec4899,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.86,
      roughness: 0.32,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    const lotusMat = new THREE.MeshStandardMaterial({
      color: 0xfce7f3,
      emissive: 0xf472b6,
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.05,
    });

    // Swirling ring of Hana-Hana no Mi pink sakura petals
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 6), petalMat);
      petal.scale.set(1.3, 0.38, 0.72);
      petal.position.set(Math.cos(a) * 0.30, (i % 3 - 1) * 0.14 + 0.06, Math.sin(a) * 0.30);
      petal.rotation.set(a * 0.5, a, 0.65);
      g.add(petal);
    }

    const coreFlower = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), lotusMat);
    g.add(coreFlower);

    return g;
  }

  function buildMisaNoteProp() {
    const g = new THREE.Group();
    g.name = 'prop_misa_note';
    g.userData.uprightInWorld = true;

    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 360;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, 256, 360);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, 228, 332);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px "Times New Roman", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('DEATH', 128, 108);
    ctx.fillText('NOTE', 128, 152);
    const coverTex = new THREE.CanvasTexture(c);
    coverTex.colorSpace = THREE.SRGBColorSpace;

    const coverMat = new THREE.MeshStandardMaterial({
      map: coverTex,
      roughness: 0.62,
      metalness: 0.08,
    });
    const pageMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.85,
      metalness: 0.0,
    });
    const spineMat = new THREE.MeshStandardMaterial({
      color: 0x09090b,
      roughness: 0.72,
      metalness: 0.06,
    });

    const book = new THREE.Group();
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.065), pageMat);
    book.add(pages);
    const frontCover = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.57, 0.014), coverMat);
    frontCover.position.z = 0.036;
    book.add(frontCover);
    const backCover = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.57, 0.014), spineMat);
    backCover.position.z = -0.036;
    book.add(backCover);

    book.rotation.set(-0.24, 0.36, 0.14);
    g.add(book);
    return enableShadows(g);
  }

  function buildRyukWingsProp() {
    const g = new THREE.Group();
    g.name = 'prop_ryuk_wings';

    const wingMat = new THREE.MeshStandardMaterial({
      color: 0x0b0d13,
      roughness: 0.74,
      metalness: 0.10,
      side: THREE.DoubleSide,
    });
    const quillMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.62,
      metalness: 0.16,
    });

    for (const side of [-1, 1]) {
      const wing = new THREE.Group();
      wing.position.set(side * 0.28, 0.24, -0.08);

      const arch = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(side * 0.92, 0.86, -0.18),
        new THREE.Vector3(side * 1.82, 0.34, -0.34),
        new THREE.Vector3(side * 2.08, -0.84, -0.24),
      ]);
      wing.add(new THREE.Mesh(new THREE.TubeGeometry(arch, 20, 0.09, 8, false), quillMat));

      // Tattered jagged black Shinigami primary wing feathers
      for (let i = 0; i < 8; i++) {
        const t = 0.15 + i * 0.11;
        const pt = arch.getPoint(t);
        const feather = new THREE.Mesh(
          new THREE.ConeGeometry(0.15, 1.18 + (i % 3) * 0.22, 4),
          wingMat
        );
        feather.scale.set(1.0, 1.0, 0.24);
        feather.position.set(pt.x, pt.y - 0.50, pt.z);
        feather.rotation.set(0.08, 0, Math.PI + side * (0.28 - i * 0.05));
        wing.add(feather);
      }
      g.add(wing);
    }

    return enableShadows(g);
  }

  function buildRyukAppleProp() {
    const g = new THREE.Group();
    g.name = 'prop_ryuk_apple';
    g.userData.uprightInWorld = true;

    const redMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.22,
      metalness: 0.08,
    });
    const stemMat = new THREE.MeshStandardMaterial({
      color: 0x78350f,
      roughness: 0.80,
      metalness: 0.02,
    });
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.62,
      metalness: 0.02,
    });

    const apple = new THREE.Mesh(new THREE.SphereGeometry(0.20, 18, 16), redMat);
    apple.scale.set(1.04, 0.94, 1.04);
    g.add(apple);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.12, 8), stemMat);
    stem.position.set(0, 0.20, 0);
    stem.rotation.z = 0.22;
    g.add(stem);

    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), leafMat);
    leaf.scale.set(1.4, 0.35, 0.8);
    leaf.position.set(0.06, 0.22, 0);
    leaf.rotation.z = 0.45;
    g.add(leaf);

    return enableShadows(g);
  }

  function buildGaaraGourdProp() {
    const g = new THREE.Group();
    g.name = 'prop_gaara_gourd';

    // Textured cracked desert Sand Gourd canvas with dark kanji seal
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#c8ab81';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(92, 68, 42, 0.35)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 18; i++) {
      const x = (i * 47) % 512;
      const y = (i * 73) % 512;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 28, y + 36);
      ctx.lineTo(x + 12, y + 72);
      ctx.stroke();
    }
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 8;
    ctx.strokeRect(204, 210, 104, 104);
    ctx.fillStyle = '#18181b';
    ctx.font = 'bold 64px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('沙', 256, 264);

    const gourdTex = new THREE.CanvasTexture(c);
    gourdTex.colorSpace = THREE.SRGBColorSpace;

    const gourdMat = new THREE.MeshStandardMaterial({
      map: gourdTex,
      roughness: 0.84,
      metalness: 0.03,
    });
    const crimsonRopeMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      roughness: 0.78,
      metalness: 0.04,
    });
    const plugMat = new THREE.MeshStandardMaterial({
      color: 0x926e45,
      roughness: 0.82,
      metalness: 0.02,
    });

    const gourd = new THREE.Group();

    const lowerBulb = new THREE.Mesh(new THREE.SphereGeometry(0.76, 22, 18), gourdMat);
    lowerBulb.scale.set(0.98, 1.06, 0.90);
    lowerBulb.position.set(0, -0.44, 0);
    gourd.add(lowerBulb);

    const upperBulb = new THREE.Mesh(new THREE.SphereGeometry(0.54, 20, 16), gourdMat);
    upperBulb.scale.set(0.96, 1.08, 0.90);
    upperBulb.position.set(0, 0.48, 0);
    gourd.add(upperBulb);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.28, 0.28, 16), gourdMat);
    neck.position.set(0, 1.02, 0);
    gourd.add(neck);

    const plug = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.20, 14), plugMat);
    plug.position.set(0, 1.20, 0);
    gourd.add(plug);

    const waistRope = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.065, 10, 24), crimsonRopeMat);
    waistRope.rotation.x = Math.PI / 2;
    waistRope.position.set(0, 0.04, 0);
    gourd.add(waistRope);

    gourd.position.set(0.10, 0.10, -0.58);
    gourd.rotation.set(0.06, 0.0, -0.44);
    g.add(gourd);
    return enableShadows(g);
  }

  function buildGaaraSandProp() {
    const g = new THREE.Group();
    g.name = 'prop_gaara_sand';

    const sandMat = new THREE.MeshStandardMaterial({
      color: 0xd9b37c,
      roughness: 0.86,
      metalness: 0.02,
    });
    const deepSandMat = new THREE.MeshStandardMaterial({
      color: 0xb68b52,
      roughness: 0.88,
      metalness: 0.02,
    });

    // Dynamic swirling golden desert sand streams orbiting outstretched palm
    for (let s = 0; s < 3; s++) {
      const pts = [];
      const baseAng = (s / 3) * Math.PI * 2;
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        const ang = baseAng + t * Math.PI * 2.2;
        const r = 0.12 + Math.sin(t * Math.PI) * 0.34;
        pts.push(new THREE.Vector3(Math.cos(ang) * r, (t - 0.5) * 0.52, Math.sin(ang) * r));
      }
      const stream = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.042 - s * 0.006, 8, false),
        s % 2 === 0 ? sandMat : deepSandMat
      );
      g.add(stream);
    }

    return enableShadows(g);
  }

  return {
    buildDragonslayerSword,
    buildStrawHat,
    buildWhiteDaisyProp,
    buildBlackjackCardsProp,
    buildRapierSwordProp,
    buildPuppetStringsProp,
    buildWhiskeyBottleProp,
    buildHeadphonesProp,
    buildToshiCapProp,
    buildAssaultRifleProp,
    buildCompactPistolProp,
    buildRedAppleProp,
    buildLakeToyaProp,
    buildAngelWingsProp,
    buildGbePistolProp,
    buildAkiKatanaProp,
    buildEarthGlobeProp,
    buildBuntaroPackProp,
    buildIceAxeProp,
    buildFrierenStaffProp,
    buildFernStaffProp,
    buildNarutoRasenganProp,
    buildSakuraKunaiProp,
    buildNamiClimaTactProp,
    buildMikasaOdmBladeProp,
    buildLeviOdmBladeProp,
    buildShinobuNichirinProp,
    buildRengokuNichirinProp,
    buildAgniFirePunchProp,
    buildKakashiChidoriProp,
    buildMegunaShrineProp,
    buildBrookTopHatProp,
    buildBrookCaneProp,
    buildFarneseRapierProp,
    buildTsunadeChakraProp,
    buildTobiKamuiProp,
    buildOrihimeRikkaProp,
    buildMarinBagProp,
    buildRoshiShellProp,
    buildRoshiStaffProp,
    buildRobinGlassesProp,
    buildRobinHanaProp,
    buildMisaNoteProp,
    buildRyukWingsProp,
    buildRyukAppleProp,
    buildGaaraGourdProp,
    buildGaaraSandProp,
    PROP_BUILDERS: {
      dragonslayer_sword: buildDragonslayerSword,
      straw_hat: buildStrawHat,
      white_daisy: buildWhiteDaisyProp,
      blackjack_cards: buildBlackjackCardsProp,
      rapier_sword: buildRapierSwordProp,
      puppet_strings: buildPuppetStringsProp,
      whiskey_bottle: buildWhiskeyBottleProp,
      headphones: buildHeadphonesProp,
      toshi_cap: buildToshiCapProp,
      assault_rifle: buildAssaultRifleProp,
      compact_pistol: buildCompactPistolProp,
      red_apple: buildRedAppleProp,
      lake_toya: buildLakeToyaProp,
      angel_wings: buildAngelWingsProp,
      gbe_pistol: buildGbePistolProp,
      aki_katana: buildAkiKatanaProp,
      earth_globe: buildEarthGlobeProp,
      buntaro_pack: buildBuntaroPackProp,
      ice_axe: buildIceAxeProp,
      frieren_staff: buildFrierenStaffProp,
      fern_staff: buildFernStaffProp,
      naruto_rasengan: buildNarutoRasenganProp,
      sakura_kunai: buildSakuraKunaiProp,
      nami_climatact: buildNamiClimaTactProp,
      mikasa_odm_blade: buildMikasaOdmBladeProp,
      levi_odm_blade: buildLeviOdmBladeProp,
      shinobu_nichirin: buildShinobuNichirinProp,
      rengoku_nichirin: buildRengokuNichirinProp,
      agni_firepunch: buildAgniFirePunchProp,
      kakashi_chidori: buildKakashiChidoriProp,
      meguna_shrine: buildMegunaShrineProp,
      brook_tophat: buildBrookTopHatProp,
      brook_cane: buildBrookCaneProp,
      farnese_rapier: buildFarneseRapierProp,
      tsunade_chakra: buildTsunadeChakraProp,
      tobi_kamui: buildTobiKamuiProp,
      orihime_rikka: buildOrihimeRikkaProp,
      marin_bag: buildMarinBagProp,
      roshi_shell: buildRoshiShellProp,
      roshi_staff: buildRoshiStaffProp,
      robin_glasses: buildRobinGlassesProp,
      robin_hana: buildRobinHanaProp,
      misa_note: buildMisaNoteProp,
      ryuk_wings: buildRyukWingsProp,
      ryuk_apple: buildRyukAppleProp,
      gaara_gourd: buildGaaraGourdProp,
      gaara_sand: buildGaaraSandProp,
    },
  };
}
