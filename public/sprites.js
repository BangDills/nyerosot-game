(function (root) {
  'use strict';

  function renderEyesMouth(id, state) {
    const o = '#2D1F1A';
    if (state === 'panic') {
      const sweat = `
        <path d="M132 58 C139 68 140 77 132 79 C124 77 125 68 132 58 Z" fill="#67E8F9" stroke="${o}" stroke-width="3.2"/>
        <path d="M129 66 C130 64 131 63 132 63" stroke="#FFFFFF" stroke-width="2" fill="none" stroke-linecap="round"/>
        <path d="M46 50 L36 42 M44 60 L32 60" stroke="#FBBF24" stroke-width="3.5" stroke-linecap="round"/>
      `;
      const mustache = id === 'pakrt'
        ? `<path d="M74 88 C62 84 55 95 62 103 C69 107 79 98 88 94 C97 98 109 107 118 103 C125 95 118 84 106 88 Z" fill="#FFFFFF" stroke="${o}" stroke-width="3.5" stroke-linejoin="round"/>`
        : '';
      return `
        <ellipse cx="83" cy="70" rx="10" ry="12" fill="#FFFFFF" stroke="${o}" stroke-width="3.5"/>
        <ellipse cx="106" cy="70" rx="9" ry="11.5" fill="#FFFFFF" stroke="${o}" stroke-width="3.5"/>
        <circle cx="85" cy="71" r="3" fill="${o}"/>
        <circle cx="108" cy="71" r="2.8" fill="${o}"/>
        <path d="M72 52 Q82 46 90 52" fill="none" stroke="${o}" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M99 52 Q108 46 116 53" fill="none" stroke="${o}" stroke-width="3.5" stroke-linecap="round"/>
        <ellipse cx="97" cy="96" rx="10" ry="12" fill="#7F1D1D" stroke="${o}" stroke-width="3.5"/>
        <path d="M90 102 Q97 96 104 102 Q97 108 90 102 Z" fill="#FB7185"/>
        ${mustache}
        ${sweat}
      `;
    }

    if (state === 'charge') {
      const mustache = id === 'pakrt'
        ? `<path d="M72 88 C62 82 54 90 61 97 C69 100 81 92 92 89 C103 92 115 100 121 96 C127 89 120 82 110 87 Z" fill="#FFFFFF" stroke="${o}" stroke-width="3.5" stroke-linejoin="round"/>`
        : '';
      if (id === 'anakkos') {
        return `
          <path d="M72 67 L90 73" stroke="${o}" stroke-width="4.5" stroke-linecap="round"/>
          <path d="M116 68 L100 73" stroke="${o}" stroke-width="4.5" stroke-linecap="round"/>
          <path d="M75 76 Q83 72 89 77" fill="#FFFFFF" stroke="${o}" stroke-width="3"/>
          <circle cx="84" cy="76" r="2.8" fill="${o}"/>
          <path d="M101 77 Q108 72 114 76" fill="#FFFFFF" stroke="${o}" stroke-width="3"/>
          <circle cx="108" cy="76" r="2.8" fill="${o}"/>
          <path d="M88 92 Q98 97 109 89" fill="none" stroke="${o}" stroke-width="3.5" stroke-linecap="round"/>
        `;
      }
      return `
        <ellipse cx="83" cy="74" rx="7.5" ry="7.5" fill="#FFFFFF" stroke="${o}" stroke-width="3.2"/>
        <ellipse cx="107" cy="74" rx="7" ry="7" fill="#FFFFFF" stroke="${o}" stroke-width="3.2"/>
        <circle cx="86" cy="74" r="4" fill="${o}"/>
        <circle cx="110" cy="74" r="3.8" fill="${o}"/>
        <circle cx="87.5" cy="72" r="1.4" fill="#FFFFFF"/>
        <circle cx="111.5" cy="72" r="1.4" fill="#FFFFFF"/>
        <path d="M73 61 L91 68" stroke="${o}" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M116 62 L100 68" stroke="${o}" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M86 90 Q98 99 112 87 Z" fill="#FFFFFF" stroke="${o}" stroke-width="3.2" stroke-linejoin="round"/>
        ${mustache}
      `;
    }

    if (id === 'anakkos') {
      return `
        <ellipse cx="83" cy="75" rx="7.5" ry="6.5" fill="#FFFFFF" stroke="${o}" stroke-width="3"/>
        <circle cx="84.5" cy="77" r="3.3" fill="${o}"/>
        <path d="M75 74 Q83 70 91 74 L91 68 L75 68 Z" fill="#F4C7A6"/>
        <path d="M74 74 Q83 71 91 75" stroke="${o}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <ellipse cx="107" cy="75" rx="7" ry="6.2" fill="#FFFFFF" stroke="${o}" stroke-width="3"/>
        <circle cx="108.5" cy="77" r="3.1" fill="${o}"/>
        <path d="M99 74 Q107 70 115 74 L115 68 L99 68 Z" fill="#F4C7A6"/>
        <path d="M99 74 Q107 71 115 75" stroke="${o}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <path d="M78 84 Q83 86 88 84" stroke="#B98B74" stroke-width="2" fill="none" stroke-linecap="round"/>
        <path d="M102 84 Q107 86 112 84" stroke="#B98B74" stroke-width="2" fill="none" stroke-linecap="round"/>
        <ellipse cx="97" cy="95" rx="5.5" ry="3.8" fill="#7F1D1D" stroke="${o}" stroke-width="3"/>
      `;
    }

    if (id === 'pakrt') {
      return `
        <ellipse cx="73" cy="83" rx="6" ry="3.5" fill="#F48FB1" opacity="0.55"/>
        <ellipse cx="116" cy="83" rx="5.5" ry="3.2" fill="#F48FB1" opacity="0.55"/>
        <ellipse cx="83" cy="73" rx="6.5" ry="7.2" fill="#FFFFFF" stroke="${o}" stroke-width="3"/>
        <circle cx="85" cy="74" r="3.6" fill="${o}"/>
        <circle cx="86.5" cy="72" r="1.4" fill="#FFFFFF"/>
        <ellipse cx="106" cy="73" rx="6" ry="6.8" fill="#FFFFFF" stroke="${o}" stroke-width="3"/>
        <circle cx="108" cy="74" r="3.4" fill="${o}"/>
        <circle cx="109.5" cy="72" r="1.3" fill="#FFFFFF"/>
        <path d="M73 61 Q82 57 90 61" stroke="#FFFFFF" stroke-width="6" fill="none" stroke-linecap="round"/>
        <path d="M73 61 Q82 57 90 61" stroke="${o}" stroke-width="2" fill="none" stroke-linecap="round"/>
        <path d="M99 61 Q107 57 115 61" stroke="#FFFFFF" stroke-width="6" fill="none" stroke-linecap="round"/>
        <path d="M99 61 Q107 57 115 61" stroke="${o}" stroke-width="2" fill="none" stroke-linecap="round"/>
        <path d="M73 86 C61 81 52 91 61 98 C70 102 82 94 94 90 C105 94 117 102 124 96 C129 89 120 80 109 86 C100 81 84 81 73 86 Z" fill="#FFFFFF" stroke="${o}" stroke-width="3.6" stroke-linejoin="round"/>
        <path d="M89 96 Q96 102 103 95" fill="none" stroke="${o}" stroke-width="3" stroke-linecap="round"/>
      `;
    }

    return `
      <ellipse cx="71" cy="83" rx="6" ry="3.4" fill="#F48FB1" opacity="0.5"/>
      <ellipse cx="117" cy="83" rx="5.5" ry="3.2" fill="#F48FB1" opacity="0.5"/>
      <ellipse cx="83" cy="73" rx="7" ry="8" fill="#FFFFFF" stroke="${o}" stroke-width="3.2"/>
      <circle cx="85.5" cy="74" r="4" fill="${o}"/>
      <circle cx="87.2" cy="71.5" r="1.7" fill="#FFFFFF"/>
      <ellipse cx="107" cy="73" rx="6.6" ry="7.6" fill="#FFFFFF" stroke="${o}" stroke-width="3.2"/>
      <circle cx="109.2" cy="74" r="3.8" fill="${o}"/>
      <circle cx="110.8" cy="71.5" r="1.6" fill="#FFFFFF"/>
      <path d="M74 60 Q83 56 91 60" fill="none" stroke="${o}" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M99 60 Q107 56 115 61" fill="none" stroke="${o}" stroke-width="3.4" stroke-linecap="round"/>
      ${id === 'bocah'
        ? `<path d="M84 88 Q97 104 111 88 Z" fill="#FFFFFF" stroke="${o}" stroke-width="3.2" stroke-linejoin="round"/><path d="M88 94 Q97 101 106 94" fill="none" stroke="#EF5350" stroke-width="2.6" stroke-linecap="round"/>`
        : `<path d="M87 89 Q98 98 110 88" fill="none" stroke="${o}" stroke-width="3.6" stroke-linecap="round"/>`
      }
    `;
  }

  function renderRiderSvg(id, state, extraClass) {
    const o = '#2D1F1A';
    const st = state || 'normal';
    const bodyTilt = st === 'charge' ? 'rotate(11 90 158)' : (st === 'panic' ? 'rotate(-10 90 158)' : 'rotate(0 90 158)');
    const armsPanic = st === 'panic';
    const armsCharge = st === 'charge';

    let backHair = '';
    let hairTop = '';
    let torso = '';
    let arms = '';
    let legs = '';
    let skin = '#F2BC94';

    if (id === 'bocah') {
      skin = '#F0B68A';
      legs = `
        <path d="M98 148 L118 158 L116 177" fill="none" stroke="${o}" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M98 148 L118 158 L116 177" fill="none" stroke="${skin}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M72 138 Q62 150 69 166 L94 166 L102 150 Z" fill="#1E88E5" stroke="${o}" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="M72 141 Q67 148 72 157 L88 157 L82 141 Z" fill="#42A5F5" opacity="0.55"/>
        <path d="M89 162 L94 176 L80 184" fill="none" stroke="${o}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M89 162 L94 176 L80 184" fill="none" stroke="${skin}" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M71 182 Q83 189 97 183 Q97 177 84 177 Z" fill="#26A69A" stroke="${o}" stroke-width="3.6" stroke-linejoin="round"/>
        <path d="M78 180 L87 177" stroke="#FFEB3B" stroke-width="2.6" stroke-linecap="round"/>
      `;
      torso = `
        <path d="M68 106 Q90 100 112 108 L108 148 Q90 154 68 146 Z" fill="#E53935" stroke="${o}" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M71 108 Q82 104 91 106 L86 146 Q74 146 70 144 Z" fill="#FF7066" opacity="0.55"/>
        <path d="M98 109 L110 110 L107 146 Q99 148 94 147 Z" fill="#B71C1C" opacity="0.5"/>
        <path d="M81 105 Q92 114 103 105" fill="#F0B68A" stroke="${o}" stroke-width="3.5" stroke-linecap="round"/>
      `;
      arms = armsPanic ? `
        <path d="M74 114 L52 84" stroke="${o}" stroke-width="18" stroke-linecap="round"/>
        <path d="M74 114 L52 84" stroke="${skin}" stroke-width="9.5" stroke-linecap="round"/>
        <circle cx="50" cy="80" r="8" fill="${skin}" stroke="${o}" stroke-width="4"/>
        <path d="M108 114 L132 82" stroke="${o}" stroke-width="18" stroke-linecap="round"/>
        <path d="M108 114 L132 82" stroke="${skin}" stroke-width="9.5" stroke-linecap="round"/>
        <circle cx="134" cy="78" r="8" fill="${skin}" stroke="${o}" stroke-width="4"/>
        <circle cx="72" cy="113" r="10" fill="#E53935" stroke="${o}" stroke-width="4"/>
        <circle cx="109" cy="113" r="10" fill="#E53935" stroke="${o}" stroke-width="4"/>
      ` : (armsCharge ? `
        <path d="M76 116 L112 126 L130 118" fill="none" stroke="${o}" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M76 116 L112 126 L130 118" fill="none" stroke="${skin}" stroke-width="9.5" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="133" cy="117" r="8.5" fill="${skin}" stroke="${o}" stroke-width="4"/>
        <circle cx="76" cy="116" r="10.5" fill="#E53935" stroke="${o}" stroke-width="4"/>
      ` : `
        <path d="M77 116 L104 132 L126 128" fill="none" stroke="${o}" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M77 116 L104 132 L126 128" fill="none" stroke="${skin}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="128" cy="127" r="8" fill="${skin}" stroke="${o}" stroke-width="4"/>
        <circle cx="77" cy="116" r="10.5" fill="#E53935" stroke="${o}" stroke-width="4"/>
      `);
      hairTop = `
        <path d="M51 74 C48 54 55 34 72 28 L66 15 L88 26 L98 11 L108 26 L124 22 L118 39 C130 45 131 60 124 72 C121 56 111 49 95 49 C78 49 65 56 59 73 Z" fill="#1F242D" stroke="${o}" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="M72 34 Q90 28 108 35" fill="none" stroke="#475569" stroke-width="3.2" stroke-linecap="round"/>
      `;
    } else if (id === 'pakrt') {
      skin = '#EBB289';
      legs = `
        <path d="M98 148 L119 158 L117 177" fill="none" stroke="${o}" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M98 148 L119 158 L117 177" fill="none" stroke="#5D4037" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M70 138 Q62 154 70 169 L97 169 L104 150 Z" fill="#6D4C41" stroke="${o}" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="M89 164 L94 176 L80 183" fill="none" stroke="${o}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M89 164 L94 176 L80 183" fill="none" stroke="#5D4037" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round"/>
        <ellipse cx="83" cy="183" rx="12" ry="6" fill="#3E2723" stroke="${o}" stroke-width="3.6"/>
      `;
      torso = `
        <path d="M64 106 Q90 100 114 108 L111 149 Q90 156 65 147 Z" fill="#F5B82E" stroke="${o}" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M78 119 L84 113 L90 119 L84 125 Z M96 128 L102 122 L108 128 L102 134 Z M74 136 L80 130 L86 136 L80 142 Z" fill="#B45309" opacity="0.55"/>
        <circle cx="84" cy="119" r="2" fill="#FFF8E1"/>
        <circle cx="102" cy="128" r="2" fill="#FFF8E1"/>
        <circle cx="80" cy="136" r="2" fill="#FFF8E1"/>
        <path d="M81 105 L91 116 L102 106" fill="#FFF8E1" stroke="${o}" stroke-width="3.2" stroke-linejoin="round"/>
        <line x1="91" y1="116" x2="91" y2="149" stroke="${o}" stroke-width="2.8"/>
      `;
      arms = armsPanic ? `
        <path d="M72 114 L49 85" stroke="${o}" stroke-width="19" stroke-linecap="round"/>
        <path d="M72 114 L49 85" stroke="${skin}" stroke-width="9.5" stroke-linecap="round"/>
        <circle cx="47" cy="81" r="8" fill="${skin}" stroke="${o}" stroke-width="4"/>
        <path d="M109 114 L132 82" stroke="${o}" stroke-width="19" stroke-linecap="round"/>
        <path d="M109 114 L132 82" stroke="${skin}" stroke-width="9.5" stroke-linecap="round"/>
        <circle cx="134" cy="78" r="8" fill="${skin}" stroke="${o}" stroke-width="4"/>
        <circle cx="71" cy="113" r="10.5" fill="#F5B82E" stroke="${o}" stroke-width="4"/>
        <circle cx="110" cy="113" r="10.5" fill="#F5B82E" stroke="${o}" stroke-width="4"/>
      ` : (armsCharge ? `
        <path d="M75 117 L111 126 L132 116" fill="none" stroke="${o}" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M75 117 L111 126 L132 116" fill="none" stroke="${skin}" stroke-width="9.5" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="135" cy="115" r="8.5" fill="${skin}" stroke="${o}" stroke-width="4"/>
        <circle cx="75" cy="117" r="11" fill="#F5B82E" stroke="${o}" stroke-width="4"/>
      ` : `
        <path d="M76 117 L103 132 L125 129" fill="none" stroke="${o}" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M76 117 L103 132 L125 129" fill="none" stroke="${skin}" stroke-width="9.5" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="127" cy="128" r="8" fill="${skin}" stroke="${o}" stroke-width="4"/>
        <circle cx="76" cy="117" r="11" fill="#F5B82E" stroke="${o}" stroke-width="4"/>
      `);
      const peciShift = st === 'panic' ? 'transform="translate(-4 -9) rotate(-14 90 36)"' : '';
      hairTop = `
        <path d="M52 72 Q50 56 60 52 L60 72 Z" fill="#CBD5E1" stroke="${o}" stroke-width="3.6"/>
        <path d="M124 68 Q128 56 120 51 L118 68 Z" fill="#CBD5E1" stroke="${o}" stroke-width="3.6"/>
        <g ${peciShift}>
          <path d="M53 50 L56 26 Q90 19 124 27 L125 51 Q90 44 53 50 Z" fill="#23232A" stroke="${o}" stroke-width="4.6" stroke-linejoin="round"/>
          <path d="M62 31 Q88 26 114 31" fill="none" stroke="#52525B" stroke-width="3" stroke-linecap="round"/>
        </g>
      `;
    } else if (id === 'anakkos') {
      skin = '#F4C7A6';
      backHair = `<path d="M46 92 C40 105 46 118 68 118 L112 115 C124 106 118 92 104 88 Z" fill="#5E35B1" stroke="${o}" stroke-width="4.6" stroke-linejoin="round"/>`;
      legs = `
        <path d="M98 148 L118 158 L116 177" fill="none" stroke="${o}" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M98 148 L118 158 L116 177" fill="none" stroke="#374151" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M68 139 Q60 155 68 170 L97 169 L104 150 Z" fill="#4B5563" stroke="${o}" stroke-width="4.6" stroke-linejoin="round"/>
        <path d="M88 164 L94 176 L80 183" fill="none" stroke="${o}" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M88 164 L94 176 L80 183" fill="none" stroke="#374151" stroke-width="9.5" stroke-linecap="round" stroke-linejoin="round"/>
        <ellipse cx="83" cy="183" rx="13" ry="7" fill="#67E8F9" stroke="${o}" stroke-width="3.6"/>
      `;
      torso = `
        <path d="M62 106 Q90 99 116 108 L113 151 Q90 158 63 148 Z" fill="#7E57C2" stroke="${o}" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M66 108 Q80 103 91 105 L88 149 Q73 149 66 146 Z" fill="#9575CD" opacity="0.55"/>
        <path d="M77 132 L106 132 L109 145 L75 145 Z" fill="#5E35B1" stroke="${o}" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M85 107 Q83 121 86 128" stroke="#F5F3FF" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <path d="M98 107 Q100 120 97 127" stroke="#F5F3FF" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      `;
      arms = armsPanic ? `
        <path d="M70 114 L48 84" stroke="${o}" stroke-width="22" stroke-linecap="round"/>
        <path d="M70 114 L48 84" stroke="#7E57C2" stroke-width="13" stroke-linecap="round"/>
        <circle cx="46" cy="80" r="8" fill="${skin}" stroke="${o}" stroke-width="4"/>
        <path d="M111 114 L134 83" stroke="${o}" stroke-width="22" stroke-linecap="round"/>
        <path d="M111 114 L134 83" stroke="#7E57C2" stroke-width="13" stroke-linecap="round"/>
        <circle cx="136" cy="79" r="8" fill="${skin}" stroke="${o}" stroke-width="4"/>
      ` : (armsCharge ? `
        <path d="M75 116 L112 126 L130 117" fill="none" stroke="${o}" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M75 116 L112 126 L130 117" fill="none" stroke="#7E57C2" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="134" cy="116" r="8.2" fill="${skin}" stroke="${o}" stroke-width="4"/>
      ` : `
        <path d="M75 117 L102 133 L125 129" fill="none" stroke="${o}" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M75 117 L102 133 L125 129" fill="none" stroke="#7E57C2" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="128" cy="128" r="8" fill="${skin}" stroke="${o}" stroke-width="4"/>
      `);
      const messyExtra = st === 'panic' ? 'M86 24 L92 6 L102 22' : 'M85 26 Q94 14 102 26';
      hairTop = `
        <path d="M51 74 C45 50 56 26 84 26 L88 18 L99 26 C122 28 132 45 126 70 C119 52 108 49 95 56 C86 48 72 52 62 63 L59 74 Z" fill="#3E2723" stroke="${o}" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="${messyExtra}" fill="none" stroke="#3E2723" stroke-width="5" stroke-linecap="round"/>
        <path d="M68 35 Q88 30 107 37" fill="none" stroke="#6D4C41" stroke-width="3" stroke-linecap="round"/>
      `;
    } else {
      skin = '#F1B990';
      const tailLift = st === 'panic' ? '-12' : '0';
      backHair = `<g transform="translate(0 ${tailLift})"><path d="M54 44 C32 34 22 50 28 70 C36 62 42 64 47 76 C56 68 58 55 54 44 Z" fill="#3E2723" stroke="${o}" stroke-width="4.5" stroke-linejoin="round"/></g>`;
      legs = `
        <path d="M98 148 L118 158 L116 177" fill="none" stroke="${o}" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M98 148 L118 158 L116 177" fill="none" stroke="#334155" stroke-width="9.5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M70 139 Q62 155 70 169 L97 169 L104 150 Z" fill="#334155" stroke="${o}" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="M89 164 L94 176 L80 183" fill="none" stroke="${o}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M89 164 L94 176 L80 183" fill="none" stroke="#334155" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M70 183 Q84 190 98 183 Q97 175 84 176 Z" fill="#00897B" stroke="${o}" stroke-width="3.6" stroke-linejoin="round"/>
        <path d="M74 185 L95 184" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"/>
      `;
      torso = `
        <path d="M67 106 Q90 100 113 108 L109 148 Q90 155 67 146 Z" fill="#FFF8E7" stroke="${o}" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M74 106 L106 106 L110 148 Q90 154 71 147 Z" fill="#26A69A" stroke="${o}" stroke-width="4" stroke-linejoin="round"/>
        <path d="M77 109 L88 109 L87 145 L75 144 Z" fill="#4DB6AC" opacity="0.5"/>
        <rect x="84" y="128" width="17" height="11" rx="3" fill="#00796B" stroke="${o}" stroke-width="2.6"/>
      `;
      arms = armsPanic ? `
        <path d="M73 114 L50 84" stroke="${o}" stroke-width="18" stroke-linecap="round"/>
        <path d="M73 114 L50 84" stroke="${skin}" stroke-width="9.5" stroke-linecap="round"/>
        <circle cx="48" cy="80" r="8" fill="${skin}" stroke="${o}" stroke-width="4"/>
        <path d="M109 114 L132 82" stroke="${o}" stroke-width="18" stroke-linecap="round"/>
        <path d="M109 114 L132 82" stroke="${skin}" stroke-width="9.5" stroke-linecap="round"/>
        <circle cx="134" cy="78" r="8" fill="${skin}" stroke="${o}" stroke-width="4"/>
        <circle cx="72" cy="113" r="10" fill="#FFF8E7" stroke="${o}" stroke-width="4"/>
        <circle cx="110" cy="113" r="10" fill="#FFF8E7" stroke="${o}" stroke-width="4"/>
      ` : (armsCharge ? `
        <path d="M75 116 L111 126 L132 117" fill="none" stroke="${o}" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M75 116 L111 126 L132 117" fill="none" stroke="${skin}" stroke-width="9.5" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="134" cy="116" r="8.5" fill="${skin}" stroke="${o}" stroke-width="4"/>
        <circle cx="75" cy="116" r="10.5" fill="#FFF8E7" stroke="${o}" stroke-width="4"/>
      ` : `
        <path d="M76 116 L104 132 L125 129" fill="none" stroke="${o}" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M76 116 L104 132 L125 129" fill="none" stroke="${skin}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="128" cy="128" r="8" fill="${skin}" stroke="${o}" stroke-width="4"/>
        <circle cx="76" cy="116" r="10.5" fill="#FFF8E7" stroke="${o}" stroke-width="4"/>
      `);
      hairTop = `
        <path d="M51 74 C49 44 64 26 92 26 C116 26 130 43 125 69 C117 53 102 48 84 48 C70 48 61 57 59 73 Z" fill="#3E2723" stroke="${o}" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="M47 46 L25 38 L31 49 L21 56 L47 54 Z" fill="#00897B" stroke="${o}" stroke-width="3.6" stroke-linejoin="round"/>
        <path d="M52 49 Q90 38 124 49 L123 58 Q90 47 53 58 Z" fill="#00897B" stroke="${o}" stroke-width="4" stroke-linejoin="round"/>
        <path d="M62 50 Q88 43 114 50" fill="none" stroke="#4DB6AC" stroke-width="2.4" stroke-linecap="round"/>
      `;
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 200" width="180" height="200" class="${extraClass || ''}" overflow="visible">
      ${legs}
      <g transform="${bodyTilt}">
        ${backHair}
        ${torso}
        <rect x="83" y="96" width="16" height="14" rx="5" fill="${skin}" stroke="${o}" stroke-width="3.6"/>
        <circle cx="54" cy="75" r="9.5" fill="${skin}" stroke="${o}" stroke-width="4.2"/>
        <path d="M54 68 C54 38 72 28 94 28 C117 28 128 45 128 71 C128 93 114 108 92 108 C71 108 54 93 54 68 Z" fill="${skin}" stroke="${o}" stroke-width="4.8" stroke-linejoin="round"/>
        <path d="M66 96 Q90 109 116 95 Q107 107 92 107 Q77 107 66 96 Z" fill="#D4956E" opacity="0.35"/>
        ${renderEyesMouth(id, st)}
        ${hairTop}
        ${arms}
      </g>
    </svg>`;
  }

  const mountImages = {};
  const riderImages = {};
  let readyPromise = null;

  function getMountSrc(mountId) {
    if (root.INLINE_MOUNTS && root.INLINE_MOUNTS[mountId]) {
      return root.INLINE_MOUNTS[mountId];
    }
    return `./assets/mounts/${mountId}.png`;
  }

  function loadImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function preloadAssets() {
    if (readyPromise) return readyPromise;
    const tasks = [];
    const mounts = root.GameCore.MOUNT_IDS;
    const riders = root.GameCore.RIDER_IDS;
    const poses = ['normal', 'charge', 'panic'];

    for (const mId of mounts) {
      tasks.push(
        loadImage(getMountSrc(mId)).then((img) => {
          mountImages[mId] = img;
        })
      );
    }
    for (const rId of riders) {
      riderImages[rId] = {};
      for (const pose of poses) {
        const svg = renderRiderSvg(rId, pose, '');
        const uri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
        tasks.push(
          loadImage(uri).then((img) => {
            riderImages[rId][pose] = img;
          })
        );
      }
    }
    readyPromise = Promise.all(tasks);
    return readyPromise;
  }

  function renderCompositeHtml(riderId, mountId, state, widthPx) {
    const m = root.GameCore.MOUNTS[mountId];
    const w = widthPx || 168;
    const scale = w / m.w;
    const mountH = Math.round(m.h * scale);
    const ax = m.anchor.x * w;
    const ay = m.anchor.y * mountH;
    const riderW = Math.round(w * m.riderScale);
    const riderH = Math.round(riderW * (200 / 180));
    const rLeft = Math.round(ax - riderW * 0.50);
    const rTop = Math.round(ay - riderH * 0.825 + m.riderOffsetY * scale);
    return `
      <div class="composite-pair" style="width:${w}px;height:${mountH}px;">
        <img src="${getMountSrc(mountId)}" alt="${m.name}" draggable="false" style="width:100%;height:100%;object-fit:contain;display:block;"/>
        <div style="position:absolute;left:${rLeft}px;top:${rTop}px;width:${riderW}px;height:${riderH}px;">
          ${renderRiderSvg(riderId, state || 'normal', 'w-full-h-full')}
        </div>
      </div>
    `;
  }

  function drawMountedPlayer(ctx, p, time, isMe) {
    if (p.state === 'OUT') return;
    const m = root.GameCore.MOUNTS[p.mountId];
    if (!m) return;

    const fallScale = p.state === 'FALLING' ? Math.max(0.06, p.fallScale || 0.2) : 1;
    const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    const drawW = m.w * m.drawScale;
    const drawH = m.h * m.drawScale;

    ctx.save();
    ctx.translate(p.x, p.y);

    // Aim arrow & charge meter on ground when CHARGING
    if (p.state === 'CHARGING') {
      const ratio = p.chargeRatio || 0;
      const arrowLen = 48 + ratio * 56;
      ctx.save();
      ctx.rotate(p.angle);
      // Translucent charge bar ribbon
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.roundRect(12, -9, arrowLen - 6, 18, 9);
      ctx.fill();

      const grad = ctx.createLinearGradient(12, 0, 12 + arrowLen, 0);
      grad.addColorStop(0, '#FDE047');
      grad.addColorStop(0.55, '#FB923C');
      grad.addColorStop(1, '#EF4444');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(14, -7, Math.max(14, (arrowLen - 14) * Math.max(0.25, ratio)), 14, 7);
      ctx.fill();

      // Arrow head
      ctx.fillStyle = ratio > 0.78 ? '#EF4444' : '#FDE047';
      ctx.strokeStyle = '#2D1F1A';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(arrowLen + 14, 0);
      ctx.lineTo(arrowLen - 4, -14);
      ctx.lineTo(arrowLen - 4, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Shadow on ice (shrinks when Ayam jumps)
    const airRatio = Math.min(1, (p.airHeight || 0) / 40);
    const shScale = (1 - airRatio * 0.4) * fallScale;
    ctx.fillStyle = 'rgba(12, 46, 74, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 16, m.radius * 1.15 * shScale, m.radius * 0.52 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Player color ground ring
    if (p.state !== 'FALLING') {
      if (p.team) {
        ctx.fillStyle = p.team === 'blue' ? 'rgba(56, 189, 248, 0.35)' : 'rgba(244, 63, 94, 0.35)';
        ctx.beginPath();
        ctx.ellipse(0, 15, (m.radius + 14), (m.radius * 0.56 + 8), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = isMe ? '#FFFFFF' : p.color;
      ctx.lineWidth = isMe ? 4.5 : 3;
      ctx.beginPath();
      ctx.ellipse(0, 15, (m.radius + 7), (m.radius * 0.5 + 4), 0, 0, Math.PI * 2);
      ctx.stroke();
      if (isMe) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(0, 15, (m.radius + 11), (m.radius * 0.5 + 6.5), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Power-up & Skill auras
    if (p.gripTimer > 0) {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.ellipse(0, 14, m.radius + 13, m.radius * 0.58 + 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (p.anchorTimer > 0) {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.26)';
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 14, m.radius + 16, m.radius * 0.65 + 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Bobbing / squash-stretch / tilt
    let bobY = 0;
    let scaleX = fallScale;
    let scaleY = fallScale;
    let tilt = 0;

    if (p.state === 'MOVE') {
      const moveAmt = Math.min(1, speed / 180);
      bobY = -Math.abs(Math.sin(time * (6 + moveAmt * 8) + p.slot * 1.4)) * (2.5 + moveAmt * 5.5);
      tilt = Math.max(-0.14, Math.min(0.14, (p.vx * 0.00045)));
    } else if (p.state === 'CHARGING') {
      const vibe = Math.sin(time * 42) * 1.8 * (p.chargeRatio || 0.3);
      bobY = 3 + vibe * 0.3;
      scaleX *= 1.07 + (p.chargeRatio || 0) * 0.06;
      scaleY *= 0.91 - (p.chargeRatio || 0) * 0.07;
      tilt = -0.08 * p.facing;
    } else if (p.state === 'DASHING') {
      scaleX *= 1.18;
      scaleY *= 0.84;
      tilt = 0.14 * p.facing;
    } else if (p.state === 'SKIDDING') {
      tilt = -0.22 * p.facing + Math.sin(time * 28) * 0.04;
      scaleX *= 0.94;
      scaleY *= 1.05;
    } else if (p.state === 'FALLING') {
      tilt = time * 6 * p.facing;
    }

    ctx.translate(0, -(p.airHeight || 0) + bobY);
    if (p.hitFlash > 0) {
      ctx.filter = 'brightness(1.45)';
    }

    ctx.rotate(tilt);
    ctx.scale(p.facing * scaleX, scaleY);

    // Merak evade aura (fanned cyan-gold shimmer behind soaring player)
    if (p.evadeTimer > 0) {
      ctx.save();
      ctx.translate(0, -14);
      for (let k = -3; k <= 3; k++) {
        const a = -Math.PI / 2 + k * 0.28 + Math.sin(time * 16 + k) * 0.06;
        ctx.strokeStyle = k % 2 === 0 ? 'rgba(34, 211, 238, 0.72)' : 'rgba(253, 224, 71, 0.7)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, 8);
        ctx.lineTo(Math.cos(a) * (m.radius + 26), Math.sin(a) * (m.radius + 26) + 8);
        ctx.stroke();
      }
      ctx.restore();
      ctx.globalAlpha = 0.85;
    }

    // Wool puff bubble behind/around Domba when active
    if (p.woolTimer > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4;
      const puffR = m.radius * (1.55 + Math.sin(time * 18) * 0.09);
      ctx.beginPath();
      ctx.arc(0, -10, puffR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Spinning Panda Ball transformation when Panda Roll is active!
    if (p.ballTimer > 0) {
      const ballR = m.radius + 4;
      ctx.save();
      ctx.translate(0, -ballR + 14);
      // Emerald speed aura ring
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.88)';
      ctx.lineWidth = 5;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, ballR + 8, time * 10, time * 10 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.rotate(time * 14);
      // Round ears peeking out of the spinning ball
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#2D1F1A';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(-ballR * 0.62, -ballR * 0.7, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ballR * 0.62, -ballR * 0.7, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Main white ball body
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, ballR, 0, Math.PI * 2);
      ctx.fill();

      // Bold black panda swirl bands
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, ballR - 1, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.ellipse(-ballR * 0.35, -ballR * 0.55, ballR * 0.68, ballR * 0.42, -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(ballR * 0.45, ballR * 0.48, ballR * 0.7, ballR * 0.38, -0.4, 0, Math.PI * 2);
      ctx.fill();
      // Cute panda eye patch & glossy highlight
      ctx.beginPath();
      ctx.ellipse(-8, -4, 7.5, 6, -0.2, 0, Math.PI * 2);
      ctx.ellipse(9, -4, 7.5, 6, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-7, -5, 2.5, 0, Math.PI * 2);
      ctx.arc(10, -5, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Outer cel-shaded border
      ctx.strokeStyle = '#2D1F1A';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, ballR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else {
      // Draw Mount PNG centered on ground contact
      const mImg = mountImages[p.mountId];
      const mLeft = -drawW * 0.5;
      const mTop = -drawH + 18;
      if (mImg) {
        ctx.drawImage(mImg, mLeft, mTop, drawW, drawH);
      } else {
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.arc(0, -14, m.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw Rider SVG anchored exactly to saddle_anchor
      const pose = p.state === 'SKIDDING' || p.state === 'FALLING' || p.roarStunTimer > 0
        ? 'panic'
        : (p.state === 'CHARGING' || p.state === 'DASHING' ? 'charge' : 'normal');
      const rImg = riderImages[p.riderId] && riderImages[p.riderId][pose];
      if (rImg) {
        const rW = drawW * m.riderScale;
        const rH = rW * (200 / 180);
        const ax = mLeft + m.anchor.x * drawW;
        const ay = mTop + m.anchor.y * drawH;
        const rLeft = ax - rW * 0.50;
        const rTop = ay - rH * 0.825 + m.riderOffsetY * m.drawScale;
        ctx.drawImage(rImg, rLeft, rTop, rW, rH);
      }
    }

    ctx.restore();

    // Orbiting golden stun stars above head when stunned by Harimau roar
    if (p.roarStunTimer > 0 && p.state !== 'FALLING') {
      ctx.save();
      ctx.translate(p.x, p.y - drawH - 2 - (p.airHeight || 0));
      for (let s = 0; s < 3; s++) {
        const ang = time * 6.5 + (s * Math.PI * 2) / 3;
        const sx = Math.cos(ang) * 24;
        const sy = Math.sin(ang) * 7;
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = '#2D1F1A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let pt = 0; pt < 10; pt++) {
          const r = pt % 2 === 0 ? 7.5 : 3.4;
          const pa = -Math.PI / 2 + (pt * Math.PI) / 5;
          const px = sx + Math.cos(pa) * r;
          const py = sy + Math.sin(pa) * r;
          if (pt === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Name tag + status badge (unflipped)
    if (p.state !== 'FALLING') {
      ctx.save();
      ctx.translate(p.x, p.y - drawH - 22 - (p.airHeight || 0));
      const tag = p.name;
      ctx.font = '800 12px system-ui, -apple-system, sans-serif';
      const tw = ctx.measureText(tag).width + 16;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-tw / 2, -11, tw, 20, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = (!p.team && p.slot === 1) ? '#1F2937' : '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, 0, -0.5);

      if (p.chiliTimer > 0) {
        ctx.font = '14px system-ui';
        ctx.fillText('🔥', tw / 2 + 10, -1);
      } else if (p.gripTimer > 0) {
        ctx.font = '14px system-ui';
        ctx.fillText('👟', tw / 2 + 10, -1);
      }

      if (p.roarStunTimer > 0) {
        ctx.font = '900 12px system-ui, sans-serif';
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = '#2D1F1A';
        ctx.lineWidth = 3;
        ctx.strokeText('★', -tw / 2 - 10, -1);
        ctx.fillText('★', -tw / 2 - 10, -1);
      } else if (p.state === 'SKIDDING') {
        ctx.font = '900 12px system-ui, sans-serif';
        ctx.fillStyle = '#FEF08A';
        ctx.strokeStyle = '#2D1F1A';
        ctx.lineWidth = 3;
        ctx.strokeText('!', tw / 2 + 10, -12);
        ctx.fillText('!', tw / 2 + 10, -12);
      }
      ctx.restore();
    }
  }

  root.SpriteLib = {
    preloadAssets,
    renderRiderSvg,
    renderCompositeHtml,
    drawMountedPlayer,
    getMountSrc
  };
})(window);
