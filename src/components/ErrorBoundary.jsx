import { Component } from 'react'
import Fallback from './Fallback'

export default class ErrorBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error, info) { console.error('Scene ErrorBoundary caught:', error, info) }
  render() { return this.state.failed ? <Fallback /> : this.props.children }
}
